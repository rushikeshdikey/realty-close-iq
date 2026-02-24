"""Call sessions CRUD — ported from app/api/calls/route.ts and app/api/calls/[sessionId]/route.ts"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
import uuid

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.lead import Lead
from app.models.call_session import CallSession
from app.models.enums import Role, LeadStatus
from app.schemas.call import CallCreate, CallUpdate

router = APIRouter()


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


@router.post("", status_code=201)
async def create_call_session(
    body: CallCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    if not body.leadId:
        raise HTTPException(status_code=400, detail="leadId is required")

    # Verify lead belongs to builder (and agent if not admin)
    query = select(Lead).where(
        Lead.id == body.leadId,
        Lead.builderId == current_user.builderId,
    )
    if current_user.role != Role.BUILDER_ADMIN:
        query = query.where(Lead.agentId == current_user.id)

    result = await db.execute(query)
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    session = CallSession(
        id=_cuid(),
        leadId=body.leadId,
        agentId=current_user.id,
    )
    db.add(session)

    # Update lead status to CONTACTED if NEW
    if lead.status == LeadStatus.NEW:
        lead.status = LeadStatus.CONTACTED

    await db.flush()

    return {
        "id": session.id,
        "leadId": session.leadId,
        "agentId": session.agentId,
        "outcome": session.outcome.value,
        "createdAt": session.createdAt.isoformat() if session.createdAt else None,
    }


@router.get("/{session_id}")
async def get_call_session(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    query = select(CallSession).options(
        selectinload(CallSession.lead).selectinload(Lead.project),
        selectinload(CallSession.agent),
    ).where(CallSession.id == session_id)

    if current_user.role != Role.BUILDER_ADMIN:
        query = query.where(CallSession.agentId == current_user.id)

    result = await db.execute(query)
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="Call session not found")

    return _session_to_dict(session)


@router.patch("/{session_id}")
async def update_call_session(
    session_id: str,
    body: CallUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    result = await db.execute(
        select(CallSession).where(
            CallSession.id == session_id,
            CallSession.agentId == current_user.id,
        )
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="Call session not found")

    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(session, key, value)

    await db.flush()
    return _session_to_dict(session)


def _session_to_dict(s: CallSession) -> dict:
    data = {
        "id": s.id,
        "leadId": s.leadId,
        "agentId": s.agentId,
        "durationSeconds": s.durationSeconds,
        "transcript": s.transcript,
        "aiSummary": s.aiSummary,
        "languageDetected": s.languageDetected,
        "objectionsHit": s.objectionsHit or [],
        "scriptsUsed": s.scriptsUsed or [],
        "outcome": s.outcome.value if s.outcome else None,
        "agentNotes": s.agentNotes,
        "nextAction": s.nextAction,
        "recordingUrl": s.recordingUrl,
        "followUpCreated": s.followUpCreated,
        "createdAt": s.createdAt.isoformat() if s.createdAt else None,
        "telephonyCallId": s.telephonyCallId,
        "callStatus": s.callStatus,
    }

    if s.lead:
        data["lead"] = {
            "id": s.lead.id,
            "name": s.lead.name,
            "phone": s.lead.phone,
            "email": s.lead.email,
            "budget": s.lead.budget,
            "configPref": s.lead.configPref,
            "language": s.lead.language,
            "source": s.lead.source.value if s.lead.source else None,
            "status": s.lead.status.value if s.lead.status else None,
            "project": {
                "id": s.lead.project.id,
                "name": s.lead.project.name,
                "location": s.lead.project.location,
                "rera": s.lead.project.rera,
                "amenities": s.lead.project.amenities or [],
            } if s.lead.project else None,
        }

    if s.agent:
        data["agent"] = {
            "id": s.agent.id,
            "name": s.agent.name,
            "email": s.agent.email,
        }

    return data
