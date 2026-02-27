"""Follow-up sequence management routes."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.lead import Lead
from app.models.follow_up_sequence import FollowUpSequence
from app.models.enums import FollowUpSequenceStatus
from app.services.follow_up_sequence_service import (
    create_sequence, advance_sequence, pause_sequence,
    process_due_sequences, DEFAULT_SEQUENCES,
)

router = APIRouter()


class SequenceCreateRequest(BaseModel):
    leadId: str
    sequenceType: str = "new_lead_no_call"
    customSteps: list[dict] | None = None


@router.post("", status_code=201)
async def create(
    body: SequenceCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Create a follow-up sequence for a lead."""
    # Verify lead
    result = await db.execute(
        select(Lead).where(Lead.id == body.leadId, Lead.builderId == current_user.builderId)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Lead not found")

    seq = await create_sequence(
        db=db,
        lead_id=body.leadId,
        builder_id=current_user.builderId,
        sequence_type=body.sequenceType,
        custom_steps=body.customSteps,
    )

    return {
        "id": seq.id,
        "leadId": seq.leadId,
        "status": seq.status.value,
        "currentStep": seq.currentStep,
        "totalSteps": seq.totalSteps,
        "nextActionAt": seq.nextActionAt.isoformat() if seq.nextActionAt else None,
    }


@router.get("/lead/{lead_id}")
async def get_lead_sequence(
    lead_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Get the active follow-up sequence for a lead."""
    result = await db.execute(
        select(FollowUpSequence).where(FollowUpSequence.leadId == lead_id)
    )
    seq = result.scalar_one_or_none()
    if not seq:
        return None

    return {
        "id": seq.id,
        "leadId": seq.leadId,
        "status": seq.status.value,
        "currentStep": seq.currentStep,
        "totalSteps": seq.totalSteps,
        "steps": seq.steps,
        "nextActionAt": seq.nextActionAt.isoformat() if seq.nextActionAt else None,
        "lastActionAt": seq.lastActionAt.isoformat() if seq.lastActionAt else None,
        "lastActionType": seq.lastActionType,
    }


@router.post("/{sequence_id}/advance")
async def advance(
    sequence_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Manually advance a sequence to the next step."""
    result = await advance_sequence(db, sequence_id)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@router.post("/{sequence_id}/pause")
async def pause(
    sequence_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Pause an active sequence."""
    result = await db.execute(
        select(FollowUpSequence).where(FollowUpSequence.id == sequence_id)
    )
    seq = result.scalar_one_or_none()
    if not seq:
        raise HTTPException(status_code=404, detail="Sequence not found")

    await pause_sequence(db, seq.leadId)
    return {"success": True}


@router.get("/templates")
async def list_templates(
    current_user: Agent = Depends(get_current_user),
):
    """List available sequence templates."""
    return {
        name: {
            "name": name,
            "steps": steps,
            "totalSteps": len(steps),
        }
        for name, steps in DEFAULT_SEQUENCES.items()
    }
