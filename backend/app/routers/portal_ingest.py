"""Portal webhook ingestion router — public webhook endpoint + CRUD for
webhook configurations."""

import logging
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user, require_admin
from app.models.agent import Agent
from app.models.enums import LeadSource
from app.models.portal_webhook import PortalWebhook
from app.services.portal_ingest_service import ingest_portal_lead

logger = logging.getLogger(__name__)

router = APIRouter()


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


# ---------------------------------------------------------------------------
# Pydantic schemas
# ---------------------------------------------------------------------------

class WebhookConfigCreate(BaseModel):
    portalName: str
    webhookSecret: str
    projectId: Optional[str] = None
    agentId: Optional[str] = None
    autoCallEnabled: bool = True
    autoCallDelaySeconds: int = 30
    isActive: bool = True
    fieldMapping: Optional[dict] = None


class WebhookConfigUpdate(BaseModel):
    portalName: Optional[str] = None
    webhookSecret: Optional[str] = None
    projectId: Optional[str] = None
    agentId: Optional[str] = None
    autoCallEnabled: Optional[bool] = None
    autoCallDelaySeconds: Optional[int] = None
    isActive: Optional[bool] = None
    fieldMapping: Optional[dict] = None


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _webhook_to_dict(wh: PortalWebhook) -> dict:
    return {
        "id": wh.id,
        "builderId": wh.builderId,
        "portalName": wh.portalName,
        "webhookSecret": wh.webhookSecret,
        "projectId": wh.projectId,
        "agentId": wh.agentId,
        "autoCallEnabled": wh.autoCallEnabled,
        "autoCallDelaySeconds": wh.autoCallDelaySeconds,
        "isActive": wh.isActive,
        "fieldMapping": wh.fieldMapping,
        "leadsReceived": wh.leadsReceived,
        "createdAt": wh.createdAt.isoformat() if wh.createdAt else None,
    }


# ---------------------------------------------------------------------------
# PUBLIC — Portal webhook receiver (no auth — portals call this directly)
# ---------------------------------------------------------------------------

@router.post("/webhook/{webhook_id}", status_code=200)
async def receive_portal_webhook(
    webhook_id: str,
    payload: dict,
    db: AsyncSession = Depends(get_db),
    x_webhook_secret: Optional[str] = Header(None, alias="X-Webhook-Secret"),
):
    """Public endpoint called by real estate portals (99acres, MagicBricks,
    Housing.com, Facebook Lead Ads, JustDial, or custom webhooks).

    Verifies the webhook secret, parses the payload, deduplicates by phone,
    and creates a lead.
    """
    # Look up webhook config
    result = await db.execute(
        select(PortalWebhook).where(PortalWebhook.id == webhook_id)
    )
    portal_config = result.scalar_one_or_none()

    if not portal_config:
        raise HTTPException(status_code=404, detail="Webhook configuration not found")

    if not portal_config.isActive:
        raise HTTPException(status_code=410, detail="Webhook is deactivated")

    # Verify secret
    if not x_webhook_secret or x_webhook_secret != portal_config.webhookSecret:
        raise HTTPException(status_code=401, detail="Invalid webhook secret")

    # Ingest the lead
    try:
        lead = await ingest_portal_lead(
            db=db,
            builder_id=portal_config.builderId,
            portal_config=portal_config,
            raw_payload=payload,
        )
    except Exception:
        logger.exception("Error ingesting portal lead for webhook %s", webhook_id)
        raise HTTPException(status_code=500, detail="Failed to process webhook payload")

    if lead is None:
        return {
            "status": "skipped",
            "reason": "duplicate or missing phone",
            "webhookId": webhook_id,
        }

    return {
        "status": "created",
        "leadId": lead.id,
        "webhookId": webhook_id,
    }


# ---------------------------------------------------------------------------
# AUTHENTICATED — Webhook configuration CRUD
# ---------------------------------------------------------------------------

@router.get("/webhooks")
async def list_webhooks(
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """List all portal webhook configs for the current user's builder."""
    result = await db.execute(
        select(PortalWebhook)
        .where(PortalWebhook.builderId == current_user.builderId)
        .order_by(PortalWebhook.createdAt.desc())
    )
    webhooks = result.scalars().all()
    return [_webhook_to_dict(wh) for wh in webhooks]


@router.post("/webhooks", status_code=201)
async def create_webhook(
    body: WebhookConfigCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(require_admin),
):
    """Create a new portal webhook configuration. Admin only."""
    webhook = PortalWebhook(
        id=_cuid(),
        builderId=current_user.builderId,
        portalName=body.portalName,
        webhookSecret=body.webhookSecret,
        projectId=body.projectId,
        agentId=body.agentId,
        autoCallEnabled=body.autoCallEnabled,
        autoCallDelaySeconds=body.autoCallDelaySeconds,
        isActive=body.isActive,
        fieldMapping=body.fieldMapping,
    )
    db.add(webhook)
    await db.flush()

    logger.info(
        "Created portal webhook id=%s portal=%s builder=%s",
        webhook.id, webhook.portalName, current_user.builderId,
    )

    return _webhook_to_dict(webhook)


@router.patch("/webhooks/{webhook_id}")
async def update_webhook(
    webhook_id: str,
    body: WebhookConfigUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Update an existing portal webhook configuration."""
    result = await db.execute(
        select(PortalWebhook).where(
            PortalWebhook.id == webhook_id,
            PortalWebhook.builderId == current_user.builderId,
        )
    )
    webhook = result.scalar_one_or_none()

    if not webhook:
        raise HTTPException(status_code=404, detail="Webhook configuration not found")

    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(webhook, key, value)

    await db.flush()

    logger.info("Updated portal webhook id=%s", webhook_id)
    return _webhook_to_dict(webhook)


@router.delete("/webhooks/{webhook_id}", status_code=204)
async def delete_webhook(
    webhook_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Delete a portal webhook configuration."""
    result = await db.execute(
        select(PortalWebhook).where(
            PortalWebhook.id == webhook_id,
            PortalWebhook.builderId == current_user.builderId,
        )
    )
    webhook = result.scalar_one_or_none()

    if not webhook:
        raise HTTPException(status_code=404, detail="Webhook configuration not found")

    await db.delete(webhook)
    await db.flush()

    logger.info("Deleted portal webhook id=%s", webhook_id)
    return None
