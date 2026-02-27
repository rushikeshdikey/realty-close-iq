"""Site visit scheduling routes."""

from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.lead import Lead
from app.models.site_visit import SiteVisit
from app.models.enums import SiteVisitStatus, Role
from app.services.site_visit_service import (
    schedule_site_visit, get_upcoming_visits, update_visit_status,
    get_visits_for_lead, generate_google_maps_link,
)

router = APIRouter()


class SiteVisitCreateRequest(BaseModel):
    leadId: str
    projectId: str
    scheduledAt: datetime
    notes: str | None = None
    callSessionId: str | None = None


class SiteVisitUpdateRequest(BaseModel):
    status: str  # SCHEDULED, CONFIRMED, COMPLETED, CANCELLED, NO_SHOW
    feedback: str | None = None


@router.post("", status_code=201)
async def create_site_visit(
    body: SiteVisitCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Schedule a site visit for a lead."""
    # Verify lead belongs to builder
    result = await db.execute(
        select(Lead).where(Lead.id == body.leadId, Lead.builderId == current_user.builderId)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Lead not found")

    visit = await schedule_site_visit(
        db=db,
        lead_id=body.leadId,
        project_id=body.projectId,
        scheduled_at=body.scheduledAt,
        agent_id=current_user.id,
        call_session_id=body.callSessionId,
        notes=body.notes,
    )

    return {
        "id": visit.id,
        "leadId": visit.leadId,
        "projectId": visit.projectId,
        "scheduledAt": visit.scheduledAt.isoformat(),
        "status": visit.status.value,
    }


@router.get("/upcoming")
async def list_upcoming_visits(
    days: int = 7,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Get upcoming site visits."""
    agent_id = None if current_user.role == Role.BUILDER_ADMIN else current_user.id
    visits = await get_upcoming_visits(db, current_user.builderId, agent_id, days)
    return visits


@router.get("/lead/{lead_id}")
async def list_lead_visits(
    lead_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Get all site visits for a specific lead."""
    return await get_visits_for_lead(db, lead_id)


@router.patch("/{visit_id}")
async def update_visit(
    visit_id: str,
    body: SiteVisitUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Update site visit status."""
    try:
        status = SiteVisitStatus(body.status)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid status: {body.status}")

    try:
        visit = await update_visit_status(db, visit_id, status, body.feedback)
        return {
            "id": visit.id,
            "status": visit.status.value,
            "feedback": visit.feedback,
        }
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/maps-link")
async def get_maps_link(location: str):
    """Generate Google Maps link for a location."""
    return {"link": generate_google_maps_link(location)}
