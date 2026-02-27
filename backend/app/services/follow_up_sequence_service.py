"""Automated follow-up sequence service for CloseIQ.

Multi-touch outreach: Call -> WhatsApp -> SMS -> Call -> WhatsApp.
"""

import logging
import uuid
from datetime import datetime, timezone, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.lead import Lead
from app.models.follow_up import FollowUp
from app.models.follow_up_sequence import FollowUpSequence
from app.models.enums import FollowUpType, FollowUpSequenceStatus, LeadStatus

logger = logging.getLogger(__name__)


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


# Default sequence templates
DEFAULT_SEQUENCES = {
    "post_call_interested": [
        {"step": 1, "type": "WHATSAPP", "delayHours": 0.5, "message": "Thanks for your time! Sending you the project brochure."},
        {"step": 2, "type": "CALL", "delayHours": 24, "message": "Follow-up call to check interest level."},
        {"step": 3, "type": "WHATSAPP", "delayHours": 48, "message": "Would you like to visit the site this weekend?"},
        {"step": 4, "type": "SMS", "delayHours": 72, "message": "Limited units available. Book your site visit today!"},
        {"step": 5, "type": "CALL", "delayHours": 120, "message": "Final follow-up call."},
    ],
    "post_call_callback": [
        {"step": 1, "type": "WHATSAPP", "delayHours": 0.5, "message": "Sending project details as discussed."},
        {"step": 2, "type": "CALL", "delayHours": 4, "message": "Callback as requested."},
        {"step": 3, "type": "WHATSAPP", "delayHours": 48, "message": "Just checking in — any questions about the project?"},
    ],
    "post_call_not_reachable": [
        {"step": 1, "type": "SMS", "delayHours": 0.5, "message": "We tried reaching you about a property inquiry. Call us back!"},
        {"step": 2, "type": "CALL", "delayHours": 2, "message": "Retry call."},
        {"step": 3, "type": "WHATSAPP", "delayHours": 6, "message": "Hi! We have some great property options for you."},
        {"step": 4, "type": "CALL", "delayHours": 24, "message": "Second retry call."},
        {"step": 5, "type": "CALL", "delayHours": 72, "message": "Final call attempt."},
    ],
    "new_lead_no_call": [
        {"step": 1, "type": "CALL", "delayHours": 0, "message": "First contact call."},
        {"step": 2, "type": "WHATSAPP", "delayHours": 1, "message": "Hi! Thanks for your interest. Here are the project details."},
        {"step": 3, "type": "CALL", "delayHours": 4, "message": "Second call attempt."},
        {"step": 4, "type": "SMS", "delayHours": 24, "message": "We have premium properties matching your budget."},
        {"step": 5, "type": "CALL", "delayHours": 48, "message": "Third call attempt."},
    ],
}


async def create_sequence(
    db: AsyncSession,
    lead_id: str,
    builder_id: str,
    sequence_type: str = "new_lead_no_call",
    custom_steps: list[dict] | None = None,
) -> FollowUpSequence:
    """Create an automated follow-up sequence for a lead."""
    # Check if active sequence already exists
    result = await db.execute(
        select(FollowUpSequence).where(
            FollowUpSequence.leadId == lead_id,
            FollowUpSequence.status == FollowUpSequenceStatus.ACTIVE,
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        logger.info("Active sequence already exists for lead %s, skipping", lead_id)
        return existing

    steps = custom_steps or DEFAULT_SEQUENCES.get(sequence_type, DEFAULT_SEQUENCES["new_lead_no_call"])
    now = datetime.now(timezone.utc)
    first_delay = steps[0]["delayHours"] if steps else 0
    next_action_at = now + timedelta(hours=first_delay)

    sequence = FollowUpSequence(
        id=_cuid(),
        leadId=lead_id,
        builderId=builder_id,
        status=FollowUpSequenceStatus.ACTIVE,
        currentStep=0,
        totalSteps=len(steps),
        steps=steps,
        nextActionAt=next_action_at,
    )
    db.add(sequence)
    await db.flush()
    logger.info("Created follow-up sequence %s for lead %s (%s)", sequence.id, lead_id, sequence_type)
    return sequence


async def advance_sequence(db: AsyncSession, sequence_id: str) -> dict:
    """Execute current step and advance to next."""
    result = await db.execute(select(FollowUpSequence).where(FollowUpSequence.id == sequence_id))
    seq = result.scalar_one_or_none()
    if not seq:
        return {"error": "Sequence not found"}

    if seq.status != FollowUpSequenceStatus.ACTIVE:
        return {"error": "Sequence not active", "status": seq.status.value}

    steps = seq.steps or []
    if seq.currentStep >= len(steps):
        seq.status = FollowUpSequenceStatus.COMPLETED
        await db.flush()
        return {"done": True, "action": None}

    current = steps[seq.currentStep]
    now = datetime.now(timezone.utc)

    # Create the FollowUp record for this step
    follow_up_type = FollowUpType(current["type"])
    follow_up = FollowUp(
        id=_cuid(),
        leadId=seq.leadId,
        dueAt=now,
        type=follow_up_type,
        message=current.get("message", ""),
        language="hi-IN",
    )
    db.add(follow_up)

    # Advance to next step
    seq.currentStep += 1
    seq.lastActionAt = now
    seq.lastActionType = current["type"]

    if seq.currentStep >= len(steps):
        seq.status = FollowUpSequenceStatus.COMPLETED
        seq.nextActionAt = None
    else:
        next_step = steps[seq.currentStep]
        seq.nextActionAt = now + timedelta(hours=next_step["delayHours"])

    await db.flush()

    return {
        "done": seq.currentStep >= len(steps),
        "action": current["type"],
        "message": current.get("message", ""),
        "followUpId": follow_up.id,
    }


async def process_due_sequences(db: AsyncSession) -> int:
    """Process all sequences with due nextActionAt. Called by background task."""
    now = datetime.now(timezone.utc)
    result = await db.execute(
        select(FollowUpSequence).where(
            FollowUpSequence.status == FollowUpSequenceStatus.ACTIVE,
            FollowUpSequence.nextActionAt <= now,
        )
    )
    sequences = result.scalars().all()

    count = 0
    for seq in sequences:
        try:
            await advance_sequence(db, seq.id)
            count += 1
        except Exception:
            logger.exception("Failed to advance sequence %s", seq.id)

    if count:
        logger.info("Processed %d due follow-up sequences", count)
    return count


async def pause_sequence(db: AsyncSession, lead_id: str) -> None:
    """Pause active sequence for a lead."""
    result = await db.execute(
        select(FollowUpSequence).where(
            FollowUpSequence.leadId == lead_id,
            FollowUpSequence.status == FollowUpSequenceStatus.ACTIVE,
        )
    )
    seq = result.scalar_one_or_none()
    if seq:
        seq.status = FollowUpSequenceStatus.PAUSED
        await db.flush()


async def stop_sequence_on_conversion(db: AsyncSession, lead_id: str) -> None:
    """Stop sequence when lead converts (BOOKED or SITE_VISIT)."""
    result = await db.execute(
        select(FollowUpSequence).where(
            FollowUpSequence.leadId == lead_id,
            FollowUpSequence.status == FollowUpSequenceStatus.ACTIVE,
        )
    )
    seq = result.scalar_one_or_none()
    if seq:
        seq.status = FollowUpSequenceStatus.COMPLETED
        await db.flush()
        logger.info("Stopped sequence for lead %s due to conversion", lead_id)
