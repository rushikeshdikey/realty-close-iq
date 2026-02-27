"""WhatsApp messaging routes."""

import uuid
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.lead import Lead
from app.models.whatsapp_message import WhatsAppMessage
from app.services.whatsapp_service import (
    send_whatsapp_message, send_post_call_brochure,
    send_site_visit_confirmation, send_follow_up_message,
)

router = APIRouter()


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


class WhatsAppSendRequest(BaseModel):
    leadId: str
    templateName: str
    params: dict = {}


@router.post("/send")
async def send_message(
    body: WhatsAppSendRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Send a WhatsApp message to a lead."""
    result = await db.execute(
        select(Lead).where(Lead.id == body.leadId, Lead.builderId == current_user.builderId)
    )
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    wa_result = await send_whatsapp_message(
        phone_number=lead.phone,
        template_name=body.templateName,
        template_params=body.params,
    )

    # Log the message
    msg = WhatsAppMessage(
        id=_cuid(),
        leadId=lead.id,
        builderId=current_user.builderId,
        templateName=body.templateName,
        phoneNumber=lead.phone,
        status="sent" if wa_result["success"] else "failed",
        providerMessageId=wa_result.get("messageId"),
        errorMessage=wa_result.get("error"),
    )
    db.add(msg)
    await db.flush()

    return {
        "success": wa_result["success"],
        "messageId": msg.id,
        "error": wa_result.get("error"),
    }


@router.post("/send-brochure/{lead_id}")
async def send_brochure(
    lead_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Send project brochure to a lead after a call."""
    result = await db.execute(
        select(Lead).where(Lead.id == lead_id, Lead.builderId == current_user.builderId)
    )
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    project_name = "Property"
    if lead.projectId:
        from app.models.project import Project
        proj = await db.execute(select(Project).where(Project.id == lead.projectId))
        project = proj.scalar_one_or_none()
        if project:
            project_name = project.name

    wa_result = await send_post_call_brochure(
        phone_number=lead.phone,
        lead_name=lead.name,
        project_name=project_name,
        agent_name=current_user.name,
    )

    # Log message
    msg = WhatsAppMessage(
        id=_cuid(),
        leadId=lead.id,
        builderId=current_user.builderId,
        templateName="post_call_brochure",
        phoneNumber=lead.phone,
        status="sent" if wa_result["success"] else "failed",
        providerMessageId=wa_result.get("messageId"),
        errorMessage=wa_result.get("error"),
    )
    db.add(msg)
    await db.flush()

    return {"success": wa_result["success"], "error": wa_result.get("error")}


@router.get("/messages/{lead_id}")
async def get_messages(
    lead_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Get WhatsApp message history for a lead."""
    result = await db.execute(
        select(WhatsAppMessage)
        .where(
            WhatsAppMessage.leadId == lead_id,
            WhatsAppMessage.builderId == current_user.builderId,
        )
        .order_by(WhatsAppMessage.createdAt.desc())
    )
    messages = result.scalars().all()

    return [
        {
            "id": m.id,
            "templateName": m.templateName,
            "phoneNumber": m.phoneNumber,
            "status": m.status,
            "errorMessage": m.errorMessage,
            "createdAt": m.createdAt.isoformat() if m.createdAt else None,
        }
        for m in messages
    ]


@router.post("/webhook")
async def whatsapp_webhook(request: Request):
    """Receive delivery status webhooks from WhatsApp provider (public)."""
    body = await request.json()
    # Log and acknowledge — update message status if we can map it
    # This is a placeholder for delivery receipt handling
    return {"status": "ok"}
