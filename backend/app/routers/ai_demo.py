"""AI Demo routes — ported from app/api/calls/ai-demo/"""

import re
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
from app.models.builder import Builder
from app.models.project import Project
from app.models.unit import Unit
from app.models.enums import LeadStatus
from app.schemas.ai import AiDemoInitRequest, AiDemoTurnRequest, AiDemoTurnResponse
from app.services.ai_agent_service import (
    generate_lead_persona, build_agent_system_prompt,
    build_lead_system_prompt, generate_conversation_turn,
)
from app.services.sarvam_service import text_to_speech
from app.services.objection_detector import detect_objection

router = APIRouter()
MAX_TURNS = 12


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


@router.post("")
async def init_demo(
    body: AiDemoInitRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    if not body.leadId:
        raise HTTPException(status_code=400, detail="leadId is required")

    result = await db.execute(
        select(Lead)
        .options(selectinload(Lead.project).selectinload(Project.units))
        .where(Lead.id == body.leadId, Lead.builderId == current_user.builderId)
    )
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    # Get builder name
    builder_result = await db.execute(select(Builder).where(Builder.id == current_user.builderId))
    builder = builder_result.scalar_one_or_none()

    # Generate persona
    lead_dict = {
        "name": lead.name,
        "budget": lead.budget,
        "configPref": lead.configPref,
        "source": lead.source.value,
        "language": lead.language,
        "status": lead.status.value,
    }
    project_dict = {"location": lead.project.location} if lead.project else None
    lead_persona = generate_lead_persona(lead_dict, project_dict)

    # Build project context
    units = lead.project.units if lead.project else []
    configs = list(set(u.config for u in units))
    available_units = [u for u in units if u.status.value == "AVAILABLE"]
    min_price = min((u.priceMin for u in available_units), default=0)
    max_price = max((u.priceMax for u in available_units), default=0)

    def fmt_price(p: float) -> str:
        return f"\u20b9{p / 10000000:.1f} Cr" if p >= 10000000 else f"\u20b9{p / 100000:.0f} L"

    project_context = {
        "builderName": builder.name if builder else "Builder",
        "projectName": lead.project.name if lead.project else "Project",
        "location": lead.project.location if lead.project else "Pune",
        "rera": lead.project.rera if lead.project else None,
        "amenities": lead.project.amenities if lead.project else [],
        "priceRange": f"{fmt_price(min_price)} - {fmt_price(max_price)}" if min_price > 0 else "\u20b970L - \u20b91.4Cr",
        "configs": configs if configs else ["2BHK", "3BHK"],
    }

    # Create call session
    call_session = CallSession(id=_cuid(), leadId=body.leadId, agentId=current_user.id)
    db.add(call_session)

    if lead.status == LeadStatus.NEW:
        lead.status = LeadStatus.CONTACTED

    await db.flush()

    return {
        "sessionId": call_session.id,
        "leadPersona": lead_persona,
        "projectContext": project_context,
    }


@router.post("/turn")
async def demo_turn(
    body: AiDemoTurnRequest,
    current_user: Agent = Depends(get_current_user),
):
    system_prompt = (
        build_agent_system_prompt(body.projectContext, body.leadPersona)
        if body.speaker == "agent"
        else build_lead_system_prompt(body.leadPersona, body.projectContext)
    )

    text = await generate_conversation_turn(
        body.speaker,
        body.conversationHistory,
        system_prompt,
        body.turnNumber,
        MAX_TURNS,
    )

    is_conversation_over = "[CALL_END]" in text or body.turnNumber >= MAX_TURNS - 1
    text = text.replace("[CALL_END]", "").strip()

    detected_objection = detect_objection(text) if body.speaker == "lead" else None

    suggested_outcome = None
    if is_conversation_over:
        lower = text.lower()
        if any(w in lower for w in ("site visit", "dekhne", "aate hain")):
            suggested_outcome = "SITE_VISIT_FIXED"
        elif any(w in lower for w in ("callback", "baad mein", "sochna")):
            suggested_outcome = "CALLBACK_REQUESTED"
        else:
            suggested_outcome = "CONNECTED"

    # TTS
    tts_language = body.leadPersona.get("language", "hi-IN")
    tts_speaker = "priya" if body.speaker == "agent" else "aditya"
    tts_text = re.sub(r"[-\u2013\u2014]", " ", text)
    tts_text = re.sub(r"[*_#]", "", tts_text)
    tts_text = tts_text.replace("\u20b9", "rupees ")
    tts_text = re.sub(r"\s+", " ", tts_text).strip()

    audio = ""
    try:
        audio = await text_to_speech(tts_text, tts_language, tts_speaker)
    except Exception as e:
        print(f"[AI-DEMO] TTS failed: {e}")

    return AiDemoTurnResponse(
        text=text,
        audio=audio,
        detectedObjection=detected_objection,
        isConversationOver=is_conversation_over,
        suggestedOutcome=suggested_outcome,
    )
