"""AI routes — brief, script, summary, whatsapp-draft"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.lead import Lead
from app.models.call_session import CallSession
from app.models.project import Project
from app.schemas.ai import (
    BriefRequest, ObjectionScriptRequest, SummaryRequest, WhatsAppDraftRequest,
)
from app.services.claude_service import (
    generate_call_brief, generate_objection_script,
    generate_call_summary, draft_whatsapp_message,
)

router = APIRouter()


@router.post("/brief")
async def brief(
    body: BriefRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    result = await db.execute(
        select(Lead).where(Lead.id == body.leadId, Lead.builderId == current_user.builderId)
    )
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    # Fetch last 3 calls
    calls_result = await db.execute(
        select(CallSession)
        .where(CallSession.leadId == body.leadId)
        .order_by(CallSession.createdAt.desc())
        .limit(3)
    )
    previous_calls = calls_result.scalars().all()

    brief_data = await generate_call_brief(
        {
            "name": lead.name,
            "budget": lead.budget,
            "configPref": lead.configPref,
            "source": lead.source.value,
            "language": lead.language,
        },
        [
            {
                "outcome": c.outcome.value,
                "objectionsHit": c.objectionsHit or [],
                "aiSummary": c.aiSummary,
            }
            for c in previous_calls
        ],
    )

    return brief_data


@router.post("/script")
async def script(
    body: ObjectionScriptRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    if not body.objectionType or not body.leadId:
        raise HTTPException(status_code=400, detail="objectionType and leadId are required")

    result = await db.execute(
        select(Lead).where(Lead.id == body.leadId, Lead.builderId == current_user.builderId)
    )
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    project_details = {"name": "General", "location": "N/A", "rera": None, "amenities": []}
    if lead.projectId:
        proj_result = await db.execute(select(Project).where(Project.id == lead.projectId))
        project = proj_result.scalar_one_or_none()
        if project:
            project_details = {
                "name": project.name,
                "location": project.location,
                "rera": project.rera,
                "amenities": project.amenities or [],
            }

    scripts_data = await generate_objection_script(
        body.objectionType,
        {"budget": lead.budget, "configPref": lead.configPref},
        project_details,
    )

    return scripts_data


@router.post("/summary")
async def summary(
    body: SummaryRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    summary_data = await generate_call_summary(
        body.transcript,
        body.outcome,
        body.agentNotes,
    )

    # Update call session with summary
    if body.sessionId:
        result = await db.execute(
            select(CallSession).where(CallSession.id == body.sessionId)
        )
        session = result.scalar_one_or_none()
        if session:
            session.aiSummary = summary_data.get("summary", "")
            session.nextAction = summary_data.get("nextAction", "")

    return summary_data


@router.post("/whatsapp-draft")
async def whatsapp_draft(
    body: WhatsAppDraftRequest,
    current_user: Agent = Depends(get_current_user),
):
    message = await draft_whatsapp_message(
        body.leadName,
        body.callSummary,
        body.nextAction,
    )
    return {"message": message}
