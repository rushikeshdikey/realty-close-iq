"""Instant Lead Response — auto-call service for CloseIQ.

When a new lead arrives (portal webhook or manual entry), this service
automatically triggers an AI call to the lead within seconds.  It handles
retry logic with exponential backoff and batch processing of pending leads.
"""

import asyncio
import logging
import uuid
import base64
import json
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session
from app.models.lead import Lead
from app.models.call_session import CallSession
from app.models.did_number import DIDNumber
from app.models.enums import LeadStatus, CallOutcome
from app.services.telephony_service import initiate_call
from app.config import get_settings

logger = logging.getLogger(__name__)

settings = get_settings()

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

MAX_AUTO_CALL_ATTEMPTS = 3
RETRY_BASE_DELAY_SECONDS = 300  # 5 minutes


def _cuid() -> str:
    """Generate a cuid-like identifier compatible with the Prisma schema."""
    return "cl" + uuid.uuid4().hex[:23]


def _webhook_url() -> str:
    """Build the Telnyx webhook callback URL for auto-calls."""
    backend_url = settings.BACKEND_URL.rstrip("/")
    return f"{backend_url}/api/v1/telephony/webhook"


def _encode_client_state(data: dict) -> str:
    """Base64-encode a JSON dict for Telnyx client_state."""
    return base64.b64encode(json.dumps(data).encode()).decode()


# Statuses that mean the lead has already been reached or moved beyond initial contact.
_CONTACTED_OR_BEYOND = {
    LeadStatus.CONTACTED,
    LeadStatus.WARM,
    LeadStatus.HOT,
    LeadStatus.SITE_VISIT,
    LeadStatus.NEGOTIATION,
    LeadStatus.BOOKED,
    LeadStatus.LOST,
}


# ---------------------------------------------------------------------------
# Core: schedule_auto_call
# ---------------------------------------------------------------------------

async def schedule_auto_call(lead_id: str, delay_seconds: int = 30) -> None:
    """Main entry point — schedule an automatic outbound call to a lead.

    Parameters
    ----------
    lead_id:
        Primary key of the Lead row.
    delay_seconds:
        How long to wait before placing the call (default 30 s for near-instant
        response).  Set to 0 for immediate dialling.
    """
    if delay_seconds > 0:
        logger.info("Auto-call for lead %s scheduled in %d seconds", lead_id, delay_seconds)
        await asyncio.sleep(delay_seconds)

    async with async_session() as db:
        try:
            await _execute_auto_call(db, lead_id)
        except Exception:
            await db.rollback()
            raise


async def _execute_auto_call(db: AsyncSession, lead_id: str) -> None:
    """Perform the actual call logic inside an existing session."""

    # ------------------------------------------------------------------
    # 1. Fetch lead
    # ------------------------------------------------------------------
    result = await db.execute(select(Lead).where(Lead.id == lead_id))
    lead = result.scalar_one_or_none()

    if lead is None:
        logger.warning("Auto-call: lead %s not found — skipping", lead_id)
        return

    # ------------------------------------------------------------------
    # 2. Guard: already contacted or too many attempts
    # ------------------------------------------------------------------
    if lead.status in _CONTACTED_OR_BEYOND:
        logger.info(
            "Auto-call: lead %s already in status %s — skipping",
            lead_id,
            lead.status.value,
        )
        return

    if lead.autoCallAttempts >= MAX_AUTO_CALL_ATTEMPTS:
        logger.info(
            "Auto-call: lead %s reached max attempts (%d) — skipping",
            lead_id,
            lead.autoCallAttempts,
        )
        # Clear the schedule flag so batch processing stops retrying.
        lead.autoCallScheduled = False
        await db.commit()
        return

    # ------------------------------------------------------------------
    # 3. Find an active DID for the builder
    # ------------------------------------------------------------------
    did_result = await db.execute(
        select(DIDNumber).where(
            DIDNumber.builderId == lead.builderId,
            DIDNumber.isActive == True,  # noqa: E712
        )
    )
    did = did_result.scalar_one_or_none()

    if did is None:
        logger.error(
            "Auto-call: no active DID number for builder %s — cannot call lead %s",
            lead.builderId,
            lead_id,
        )
        return

    from_number = did.phoneNumber

    # ------------------------------------------------------------------
    # 4. Create a CallSession record
    # ------------------------------------------------------------------
    session_id = _cuid()
    agent_id = lead.agentId or did.assignedAgentId

    if agent_id is None:
        logger.error(
            "Auto-call: lead %s has no assigned agent and DID %s has no agent — skipping",
            lead_id,
            did.id,
        )
        return

    client_state = _encode_client_state({
        "sessionId": session_id,
        "leadId": lead_id,
        "autoCall": True,
    })

    call_session = CallSession(
        id=session_id,
        leadId=lead_id,
        agentId=agent_id,
        callStatus="initiating",
        callerNumber=from_number,
        calleeNumber=lead.phone,
        callDirection="outbound",
        outcome=CallOutcome.CONNECTED,  # will be updated by webhook
    )
    db.add(call_session)
    await db.flush()  # ensure the row is visible inside this transaction

    # ------------------------------------------------------------------
    # 5. Place the call via Telnyx
    # ------------------------------------------------------------------
    try:
        logger.info(
            "Auto-call: dialling lead %s at %s from %s (session %s, attempt %d)",
            lead_id,
            lead.phone,
            from_number,
            session_id,
            lead.autoCallAttempts + 1,
        )

        telnyx_result = await initiate_call(
            from_number=from_number,
            to_number=lead.phone,
            webhook_url=_webhook_url(),
            client_state=client_state,
        )

        # Persist Telnyx identifiers on the session
        call_session.telephonyCallId = telnyx_result.get("call_control_id")
        call_session.callStatus = "initiated"

        logger.info(
            "Auto-call: Telnyx call initiated for lead %s — call_control_id=%s",
            lead_id,
            telnyx_result.get("call_control_id"),
        )

    except Exception as exc:
        logger.error(
            "Auto-call: Telnyx call FAILED for lead %s (attempt %d): %s",
            lead_id,
            lead.autoCallAttempts + 1,
            exc,
        )
        call_session.callStatus = "failed"
        call_session.outcome = CallOutcome.NOT_REACHABLE
        call_session.hangupCause = str(exc)[:500]

        # Increment attempts and commit before scheduling retry
        lead.autoCallAttempts += 1
        await db.commit()

        # Schedule retry if attempts remain
        if lead.autoCallAttempts < MAX_AUTO_CALL_ATTEMPTS:
            asyncio.create_task(
                retry_failed_call(lead_id, attempt=lead.autoCallAttempts)
            )
        else:
            logger.warning(
                "Auto-call: lead %s exhausted all %d attempts",
                lead_id,
                MAX_AUTO_CALL_ATTEMPTS,
            )
        return

    # ------------------------------------------------------------------
    # 6. Update lead status
    # ------------------------------------------------------------------
    lead.status = LeadStatus.CONTACTED
    lead.autoCallAttempts += 1
    lead.autoCallScheduled = False
    lead.updatedAt = datetime.now(timezone.utc)

    await db.commit()

    logger.info("Auto-call: lead %s status updated to CONTACTED", lead_id)


# ---------------------------------------------------------------------------
# Retry logic with exponential backoff
# ---------------------------------------------------------------------------

async def retry_failed_call(lead_id: str, attempt: int = 1) -> None:
    """Schedule a retry for a failed auto-call with exponential backoff.

    Parameters
    ----------
    lead_id:
        Primary key of the Lead row.
    attempt:
        The current (1-based) attempt count — used to compute the backoff delay.
    """
    # Exponential backoff: 5 min, 10 min, 20 min ...
    delay = RETRY_BASE_DELAY_SECONDS * (2 ** (attempt - 1))
    logger.info(
        "Auto-call retry: lead %s — attempt %d, retrying in %d seconds",
        lead_id,
        attempt + 1,
        delay,
    )

    try:
        await schedule_auto_call(lead_id, delay_seconds=delay)
    except Exception:
        logger.exception(
            "Auto-call retry: unhandled error for lead %s on attempt %d",
            lead_id,
            attempt + 1,
        )


# ---------------------------------------------------------------------------
# Batch processor — meant to be called periodically
# ---------------------------------------------------------------------------

async def process_pending_auto_calls() -> None:
    """Query all leads that are flagged for auto-calling and trigger calls.

    Designed to be invoked on a schedule (e.g. every 60 seconds) as a
    background task.  Each qualifying lead is dispatched as its own asyncio
    task so that one slow/failed call does not block the rest.
    """
    async with async_session() as db:
        try:
            result = await db.execute(
                select(Lead).where(
                    Lead.autoCallScheduled == True,  # noqa: E712
                    Lead.autoCallAttempts < MAX_AUTO_CALL_ATTEMPTS,
                    Lead.status == LeadStatus.NEW,
                )
            )
            leads = result.scalars().all()
        except Exception:
            logger.exception("Auto-call batch: failed to query pending leads")
            return

    if not leads:
        logger.debug("Auto-call batch: no pending leads")
        return

    logger.info("Auto-call batch: found %d pending lead(s)", len(leads))

    tasks = []
    for lead in leads:
        # Dispatch each call with a tiny delay (0 s) since the batch processor
        # itself is already the scheduling mechanism.
        task = asyncio.create_task(
            schedule_auto_call(lead.id, delay_seconds=0),
        )
        tasks.append(task)

    # Wait for all tasks; individual failures are logged inside schedule_auto_call.
    results = await asyncio.gather(*tasks, return_exceptions=True)
    for lead, result in zip(leads, results):
        if isinstance(result, Exception):
            logger.error(
                "Auto-call batch: unhandled error for lead %s: %s",
                lead.id,
                result,
            )
