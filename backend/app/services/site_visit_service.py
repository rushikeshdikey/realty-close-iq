"""Site visit scheduling service for CloseIQ."""

import logging
import uuid
from datetime import datetime, timezone, timedelta
from urllib.parse import quote

from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.lead import Lead
from app.models.site_visit import SiteVisit
from app.models.enums import SiteVisitStatus, LeadStatus

logger = logging.getLogger(__name__)


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


def generate_google_maps_link(location: str) -> str:
    """Generate a Google Maps search link for a project location."""
    return f"https://www.google.com/maps/search/?api=1&query={quote(location)}"


async def schedule_site_visit(
    db: AsyncSession,
    lead_id: str,
    project_id: str,
    scheduled_at: datetime,
    agent_id: str | None = None,
    call_session_id: str | None = None,
    notes: str | None = None,
) -> SiteVisit:
    """Create a site visit booking and update lead status."""
    visit = SiteVisit(
        id=_cuid(),
        leadId=lead_id,
        projectId=project_id,
        agentId=agent_id,
        scheduledAt=scheduled_at,
        status=SiteVisitStatus.SCHEDULED,
        notes=notes,
        callSessionId=call_session_id,
    )
    db.add(visit)

    # Update lead status
    result = await db.execute(select(Lead).where(Lead.id == lead_id))
    lead = result.scalar_one_or_none()
    if lead and lead.status in (LeadStatus.NEW, LeadStatus.CONTACTED, LeadStatus.WARM, LeadStatus.HOT):
        lead.status = LeadStatus.SITE_VISIT

    await db.flush()
    logger.info("Site visit scheduled: %s for lead %s at %s", visit.id, lead_id, scheduled_at)
    return visit


async def get_upcoming_visits(
    db: AsyncSession,
    builder_id: str,
    agent_id: str | None = None,
    days_ahead: int = 7,
) -> list[dict]:
    """Get upcoming site visits for calendar view."""
    now = datetime.now(timezone.utc)
    end = now + timedelta(days=days_ahead)

    query = (
        select(SiteVisit)
        .join(Lead, SiteVisit.leadId == Lead.id)
        .options(
            selectinload(SiteVisit.lead),
            selectinload(SiteVisit.project),
            selectinload(SiteVisit.agent),
        )
        .where(
            Lead.builderId == builder_id,
            SiteVisit.scheduledAt >= now,
            SiteVisit.scheduledAt <= end,
            SiteVisit.status.in_([
                SiteVisitStatus.SCHEDULED,
                SiteVisitStatus.CONFIRMED,
            ]),
        )
        .order_by(SiteVisit.scheduledAt)
    )

    if agent_id:
        query = query.where(SiteVisit.agentId == agent_id)

    result = await db.execute(query)
    visits = result.scalars().all()

    return [_visit_to_dict(v) for v in visits]


async def update_visit_status(
    db: AsyncSession,
    visit_id: str,
    status: SiteVisitStatus,
    feedback: str | None = None,
) -> SiteVisit:
    """Update site visit status."""
    result = await db.execute(select(SiteVisit).where(SiteVisit.id == visit_id))
    visit = result.scalar_one_or_none()
    if not visit:
        raise ValueError(f"Site visit not found: {visit_id}")

    visit.status = status
    if feedback:
        visit.feedback = feedback

    # If completed, update lead status
    if status == SiteVisitStatus.COMPLETED:
        lead_result = await db.execute(select(Lead).where(Lead.id == visit.leadId))
        lead = lead_result.scalar_one_or_none()
        if lead and lead.status == LeadStatus.SITE_VISIT:
            lead.status = LeadStatus.NEGOTIATION

    await db.flush()
    return visit


async def get_visits_for_lead(db: AsyncSession, lead_id: str) -> list[dict]:
    """Get all site visits for a lead."""
    result = await db.execute(
        select(SiteVisit)
        .options(selectinload(SiteVisit.project), selectinload(SiteVisit.agent))
        .where(SiteVisit.leadId == lead_id)
        .order_by(SiteVisit.scheduledAt.desc())
    )
    visits = result.scalars().all()
    return [_visit_to_dict(v) for v in visits]


def _visit_to_dict(visit: SiteVisit) -> dict:
    return {
        "id": visit.id,
        "leadId": visit.leadId,
        "projectId": visit.projectId,
        "agentId": visit.agentId,
        "scheduledAt": visit.scheduledAt.isoformat() if visit.scheduledAt else None,
        "status": visit.status.value if visit.status else None,
        "notes": visit.notes,
        "feedback": visit.feedback,
        "reminderSent": visit.reminderSent,
        "createdAt": visit.createdAt.isoformat() if visit.createdAt else None,
        "lead": {"id": visit.lead.id, "name": visit.lead.name, "phone": visit.lead.phone} if visit.lead else None,
        "project": {"id": visit.project.id, "name": visit.project.name, "location": visit.project.location} if visit.project else None,
        "agent": {"id": visit.agent.id, "name": visit.agent.name} if visit.agent else None,
    }
