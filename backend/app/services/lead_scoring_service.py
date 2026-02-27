"""AI Lead Scoring service for CloseIQ.

Scores leads 0-100 based on multiple factors (budget match, engagement,
recency, source quality, status progression, call outcomes) so sales agents
can prioritise who to call first.
"""

import json
import logging
from datetime import datetime, timezone, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.lead import Lead
from app.models.call_session import CallSession
from app.models.unit import Unit
from app.models.enums import LeadStatus, LeadSource, CallOutcome

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Pure helper
# ---------------------------------------------------------------------------

def calculate_score_from_factors(factors: dict) -> int:
    """Sum individual factor scores and cap at 100."""
    total = sum(factors.values())
    return min(total, 100)


# ---------------------------------------------------------------------------
# Individual scoring factors
# ---------------------------------------------------------------------------

def _score_budget_match(lead: Lead, units: list[Unit]) -> int:
    """Budget match: 0-25 pts."""
    if lead.budget is None:
        return 10  # no budget specified

    if not units:
        return 5  # no units to compare against

    for unit in units:
        if unit.priceMin <= lead.budget <= unit.priceMax:
            return 25  # exact match

    # Check if budget is "close" (within 20% of any unit range)
    for unit in units:
        range_span = unit.priceMax - unit.priceMin if unit.priceMax > unit.priceMin else unit.priceMax * 0.2
        tolerance = max(range_span * 0.2, unit.priceMin * 0.2)
        if (unit.priceMin - tolerance) <= lead.budget <= (unit.priceMax + tolerance):
            return 15

    return 5  # no match


def _score_engagement(call_sessions: list[CallSession]) -> int:
    """Engagement level: 0-20 pts."""
    if not call_sessions:
        return 5  # new lead, no calls yet

    has_connected = any(
        cs.outcome == CallOutcome.CONNECTED for cs in call_sessions
    )
    if has_connected:
        return 20

    count = len(call_sessions)
    if count >= 2:
        return 15
    if count == 1:
        return 10

    return 5


def _score_recency(created_at: datetime) -> int:
    """Recency: 0-20 pts."""
    now = datetime.now(timezone.utc)
    # Handle timezone-naive datetimes from the DB
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    age = now - created_at

    if age <= timedelta(days=1):
        return 20
    if age <= timedelta(days=3):
        return 15
    if age <= timedelta(days=7):
        return 10
    return 5


def _score_source_quality(source: LeadSource) -> int:
    """Source quality: 0-15 pts."""
    high = {LeadSource.WALKIN, LeadSource.REFERRAL}
    medium_high = {LeadSource.META}
    medium = {LeadSource.MAGICBRICKS, LeadSource.NINETYNINE, LeadSource.HOUSING}

    if source in high:
        return 15
    if source in medium_high:
        return 12
    if source in medium:
        return 10
    return 5


def _score_status_progression(status: LeadStatus) -> int:
    """Status progression: 0-10 pts."""
    mapping = {
        LeadStatus.NEW: 3,
        LeadStatus.CONTACTED: 5,
        LeadStatus.WARM: 7,
        LeadStatus.HOT: 10,
        LeadStatus.SITE_VISIT: 10,
        LeadStatus.NEGOTIATION: 10,
        LeadStatus.BOOKED: 0,
        LeadStatus.LOST: 0,
    }
    return mapping.get(status, 0)


def _score_call_outcome(call_sessions: list[CallSession]) -> int:
    """Best call outcome bonus: 0-10 pts."""
    if not call_sessions:
        return 0

    outcome_scores = {
        CallOutcome.SITE_VISIT_FIXED: 10,
        CallOutcome.CALLBACK_REQUESTED: 7,
        CallOutcome.CONNECTED: 5,
        CallOutcome.NOT_REACHABLE: 2,
        CallOutcome.REJECTED: 0,
        CallOutcome.WRONG_NUMBER: 0,
    }

    best = 0
    for cs in call_sessions:
        score = outcome_scores.get(cs.outcome, 0)
        if score > best:
            best = score
    return best


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

async def score_lead(db: AsyncSession, lead_id: str) -> int:
    """Score a single lead and persist the result.

    Returns the computed score (0-100).
    """
    stmt = (
        select(Lead)
        .options(
            selectinload(Lead.callSessions),
            selectinload(Lead.project),
        )
        .where(Lead.id == lead_id)
    )

    result = await db.execute(stmt)
    lead = result.scalar_one_or_none()

    if lead is None:
        raise ValueError(f"Lead not found: {lead_id}")

    # Fetch project units separately if the lead has a project
    units: list[Unit] = []
    if lead.projectId:
        units_result = await db.execute(
            select(Unit).where(Unit.projectId == lead.projectId)
        )
        units = list(units_result.scalars().all())

    call_sessions: list[CallSession] = lead.callSessions or []

    factors = {
        "budget_match": _score_budget_match(lead, units),
        "engagement": _score_engagement(call_sessions),
        "recency": _score_recency(lead.createdAt),
        "source_quality": _score_source_quality(lead.source),
        "status_progression": _score_status_progression(lead.status),
        "call_outcome_bonus": _score_call_outcome(call_sessions),
    }

    total = calculate_score_from_factors(factors)

    lead.leadScore = total
    lead.scoreFactors = json.dumps(factors)
    lead.lastScoredAt = datetime.now(timezone.utc)

    await db.flush()

    logger.info("Scored lead %s: %d (factors=%s)", lead_id, total, factors)
    return total


async def bulk_score_leads(db: AsyncSession, builder_id: str) -> int:
    """Score all active leads for a builder.

    Returns the number of leads scored.
    """
    excluded = {LeadStatus.BOOKED, LeadStatus.LOST}

    stmt = (
        select(Lead)
        .where(
            Lead.builderId == builder_id,
            Lead.status.notin_(excluded),
        )
    )
    result = await db.execute(stmt)
    leads = result.scalars().all()

    count = 0
    for lead in leads:
        try:
            await score_lead(db, lead.id)
            count += 1
        except Exception:
            logger.exception("Failed to score lead %s", lead.id)

    await db.flush()
    logger.info("Bulk scored %d leads for builder %s", count, builder_id)
    return count


async def get_lead_score_breakdown(db: AsyncSession, lead_id: str) -> dict:
    """Return the detailed score breakdown for a lead.

    If the lead has not been scored yet, score it first.
    """
    result = await db.execute(select(Lead).where(Lead.id == lead_id))
    lead = result.scalar_one_or_none()

    if lead is None:
        raise ValueError(f"Lead not found: {lead_id}")

    if lead.scoreFactors is None:
        await score_lead(db, lead_id)
        # Re-fetch after scoring
        await db.refresh(lead)

    factors = json.loads(lead.scoreFactors) if lead.scoreFactors else {}

    labels = {
        "budget_match": "Budget Match (0-25)",
        "engagement": "Engagement Level (0-20)",
        "recency": "Lead Recency (0-20)",
        "source_quality": "Source Quality (0-15)",
        "status_progression": "Status Progression (0-10)",
        "call_outcome_bonus": "Call Outcome Bonus (0-10)",
    }

    breakdown = {
        "lead_id": lead_id,
        "total_score": lead.leadScore,
        "scored_at": lead.lastScoredAt.isoformat() if lead.lastScoredAt else None,
        "factors": [
            {
                "key": key,
                "label": labels.get(key, key),
                "score": value,
            }
            for key, value in factors.items()
        ],
    }

    return breakdown
