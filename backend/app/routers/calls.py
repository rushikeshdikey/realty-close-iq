"""Call sessions CRUD — ported from app/api/calls/route.ts and app/api/calls/[sessionId]/route.ts"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
import uuid

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.lead import Lead
from app.models.call_session import CallSession
from app.models.enums import Role, LeadStatus, CallOutcome
from app.schemas.call import CallCreate, CallUpdate
from app.services.call_analysis_service import analyze_call_transcript, generate_follow_up_message

router = APIRouter()


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


def _normalize_outcome(raw_outcome: str | None) -> CallOutcome:
    if not raw_outcome:
        return CallOutcome.CONNECTED

    outcome = raw_outcome.strip().upper().replace("-", "_").replace(" ", "_")
    direct_match = {
        CallOutcome.CONNECTED.value: CallOutcome.CONNECTED,
        CallOutcome.NOT_REACHABLE.value: CallOutcome.NOT_REACHABLE,
        CallOutcome.CALLBACK_REQUESTED.value: CallOutcome.CALLBACK_REQUESTED,
        CallOutcome.SITE_VISIT_FIXED.value: CallOutcome.SITE_VISIT_FIXED,
        CallOutcome.REJECTED.value: CallOutcome.REJECTED,
        CallOutcome.WRONG_NUMBER.value: CallOutcome.WRONG_NUMBER,
    }
    if outcome in direct_match:
        return direct_match[outcome]

    fallback_match = {
        "VOICEMAIL": CallOutcome.NOT_REACHABLE,
        "NO_ANSWER": CallOutcome.NOT_REACHABLE,
        "NOT_INTERESTED": CallOutcome.REJECTED,
        "CALLBACK": CallOutcome.CALLBACK_REQUESTED,
        "CALL_BACK": CallOutcome.CALLBACK_REQUESTED,
        "SITE_VISIT": CallOutcome.SITE_VISIT_FIXED,
    }
    return fallback_match.get(outcome, CallOutcome.CONNECTED)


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


class AnalyzeTranscriptRequest(BaseModel):
    """Request to analyze a call transcript."""
    transcript: str
    sessionId: str


@router.post("/{session_id}/analyze")
async def analyze_call(
    session_id: str,
    body: AnalyzeTranscriptRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Analyze call transcript for outcomes, objections, and sentiment."""
    result = await db.execute(
        select(CallSession).where(
            CallSession.id == session_id,
            CallSession.agentId == current_user.id,
        ).options(selectinload(CallSession.lead))
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Call session not found")
    
    if not body.transcript:
        raise HTTPException(status_code=400, detail="Transcript is required")
    
    # Analyze transcript
    analysis = await analyze_call_transcript(
        body.transcript,
        session.lead.name if session.lead else "Lead",
        session.objectionsHit or [],
    )
    
    # Update session with analysis results
    session.transcript = body.transcript
    session.aiSummary = analysis.get("summary", "")
    session.objectionsHit = analysis.get("objectionsHit", [])
    normalized_outcome = _normalize_outcome(analysis.get("outcome"))
    session.outcome = normalized_outcome
    session.nextAction = analysis.get("nextAction", "")
    analysis["outcome"] = normalized_outcome.value
    
    await db.commit()
    
    return {
        "sessionId": session_id,
        "analysis": analysis,
        "session": _session_to_dict(session),
    }


@router.post("/{session_id}/follow-up-message")
async def generate_follow_up(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Generate a follow-up message for the lead."""
    result = await db.execute(
        select(CallSession).where(
            CallSession.id == session_id,
            CallSession.agentId == current_user.id,
        ).options(selectinload(CallSession.lead))
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Call session not found")
    
    if not session.aiSummary:
        raise HTTPException(
            status_code=400,
            detail="Analyze transcript first using /analyze endpoint"
        )
    
    message = await generate_follow_up_message(
        session.aiSummary,
        session.lead.name if session.lead else "there",
        session.objectionsHit or [],
    )
    
    return {
        "sessionId": session_id,
        "message": message,
    }
