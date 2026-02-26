"""Leads CRUD — ported from app/api/leads/route.ts and app/api/leads/[id]/route.ts"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, or_, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
import uuid

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.lead import Lead
from app.models.call_session import CallSession
from app.models.follow_up import FollowUp
from app.models.project import Project
from app.models.enums import Role, LeadStatus, LeadSource
from app.schemas.lead import LeadCreate, LeadUpdate, LeadStageUpdate

router = APIRouter()


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


@router.get("")
async def list_leads(
    status: str | None = Query(None),
    source: str | None = Query(None),
    projectId: str | None = Query(None),
    search: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    query = select(Lead).options(
        selectinload(Lead.project),
        selectinload(Lead.agent),
    ).where(Lead.builderId == current_user.builderId)

    if current_user.role != Role.BUILDER_ADMIN:
        query = query.where(Lead.agentId == current_user.id)
    if status:
        query = query.where(Lead.status == status)
    if source:
        query = query.where(Lead.source == source)
    if projectId:
        query = query.where(Lead.projectId == projectId)
    if search:
        query = query.where(
            or_(
                Lead.name.ilike(f"%{search}%"),
                Lead.phone.contains(search),
                Lead.email.ilike(f"%{search}%"),
            )
        )

    query = query.order_by(Lead.updatedAt.desc())
    result = await db.execute(query)
    leads = result.scalars().all()

    return [_lead_to_dict(l) for l in leads]


@router.post("", status_code=201)
async def create_lead(
    body: LeadCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    if not body.name or not body.phone:
        raise HTTPException(status_code=400, detail="Name and phone are required")

    lead = Lead(
        id=_cuid(),
        name=body.name,
        phone=body.phone,
        email=body.email,
        source=body.source,
        budget=body.budget,
        configPref=body.configPref,
        language=body.language,
        notes=body.notes,
        builderId=current_user.builderId,
        projectId=body.projectId,
        agentId=body.agentId or current_user.id,
    )
    db.add(lead)
    await db.flush()

    # Reload with relations
    result = await db.execute(
        select(Lead)
        .options(selectinload(Lead.project), selectinload(Lead.agent))
        .where(Lead.id == lead.id)
    )
    lead = result.scalar_one()
    return _lead_to_dict(lead)


@router.get("/{lead_id}")
async def get_lead(
    lead_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    result = await db.execute(
        select(Lead)
        .options(
            selectinload(Lead.project),
            selectinload(Lead.agent),
            selectinload(Lead.callSessions).selectinload(CallSession.agent),
            selectinload(Lead.followUps),
        )
        .where(Lead.id == lead_id)
    )
    lead = result.scalar_one_or_none()

    if not lead or lead.builderId != current_user.builderId:
        raise HTTPException(status_code=404, detail="Lead not found")

    data = _lead_to_dict(lead)
    data["callSessions"] = [
        {
            "id": cs.id,
            "outcome": cs.outcome.value,
            "durationSeconds": cs.durationSeconds,
            "aiSummary": cs.aiSummary,
            "agentNotes": cs.agentNotes,
            "objectionsHit": cs.objectionsHit or [],
            "createdAt": cs.createdAt.isoformat() if cs.createdAt else None,
            "agent": {"id": cs.agent.id, "name": cs.agent.name} if cs.agent else None,
        }
        for cs in sorted(lead.callSessions, key=lambda x: x.createdAt, reverse=True)
    ]
    data["followUps"] = [
        {
            "id": fu.id,
            "dueAt": fu.dueAt.isoformat() if fu.dueAt else None,
            "type": fu.type.value,
            "message": fu.message,
            "done": fu.done,
            "createdAt": fu.createdAt.isoformat() if fu.createdAt else None,
        }
        for fu in sorted(lead.followUps, key=lambda x: x.dueAt)
    ]
    return data


@router.patch("/{lead_id}")
async def update_lead(
    lead_id: str,
    body: LeadUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    result = await db.execute(select(Lead).where(Lead.id == lead_id))
    lead = result.scalar_one_or_none()

    if not lead or lead.builderId != current_user.builderId:
        raise HTTPException(status_code=404, detail="Lead not found")

    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(lead, key, value)

    await db.flush()

    result = await db.execute(
        select(Lead)
        .options(selectinload(Lead.project), selectinload(Lead.agent))
        .where(Lead.id == lead_id)
    )
    lead = result.scalar_one()
    return _lead_to_dict(lead)


@router.delete("/{lead_id}")
async def delete_lead(
    lead_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    result = await db.execute(select(Lead).where(Lead.id == lead_id))
    lead = result.scalar_one_or_none()

    if not lead or lead.builderId != current_user.builderId:
        raise HTTPException(status_code=404, detail="Lead not found")

    await db.delete(lead)
    return {"success": True}


@router.patch("/{lead_id}/stage")
async def update_lead_stage(
    lead_id: str,
    body: LeadStageUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    result = await db.execute(select(Lead).where(Lead.id == lead_id))
    lead = result.scalar_one_or_none()

    if not lead or lead.builderId != current_user.builderId:
        raise HTTPException(status_code=404, detail="Lead not found")

    lead.status = body.status
    await db.flush()
    return {"id": lead.id, "status": lead.status.value}


def _lead_to_dict(lead: Lead) -> dict:
    return {
        "id": lead.id,
        "name": lead.name,
        "phone": lead.phone,
        "email": lead.email,
        "source": lead.source.value if lead.source else None,
        "budget": lead.budget,
        "configPref": lead.configPref,
        "language": lead.language,
        "notes": lead.notes,
        "status": lead.status.value if lead.status else None,
        "builderId": lead.builderId,
        "projectId": lead.projectId,
        "agentId": lead.agentId,
        "createdAt": lead.createdAt.isoformat() if lead.createdAt else None,
        "updatedAt": lead.updatedAt.isoformat() if lead.updatedAt else None,
        "project": {"id": lead.project.id, "name": lead.project.name} if lead.project else None,
        "agent": {"id": lead.agent.id, "name": lead.agent.name} if lead.agent else None,
    }
