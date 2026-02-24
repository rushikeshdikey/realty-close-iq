from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
import uuid

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.project import Project
from app.schemas.project import ProjectCreate

router = APIRouter()


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


@router.get("")
async def list_projects(
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    result = await db.execute(
        select(Project)
        .options(selectinload(Project.units))
        .where(Project.builderId == current_user.builderId)
        .order_by(Project.createdAt.desc())
    )
    projects = result.scalars().all()

    return [
        {
            "id": p.id,
            "name": p.name,
            "location": p.location,
            "rera": p.rera,
            "description": p.description,
            "amenities": p.amenities or [],
            "builderId": p.builderId,
            "createdAt": p.createdAt.isoformat() if p.createdAt else None,
            "_count": {"units": len(p.units) if p.units else 0},
        }
        for p in projects
    ]


@router.post("", status_code=201)
async def create_project(
    body: ProjectCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    project = Project(
        id=_cuid(),
        name=body.name,
        location=body.location,
        rera=body.rera,
        description=body.description,
        amenities=body.amenities or [],
        builderId=current_user.builderId,
    )
    db.add(project)
    await db.flush()

    return {
        "id": project.id,
        "name": project.name,
        "location": project.location,
        "rera": project.rera,
        "description": project.description,
        "amenities": project.amenities,
        "builderId": project.builderId,
        "createdAt": project.createdAt.isoformat() if project.createdAt else None,
    }


@router.get("/{project_id}")
async def get_project(
    project_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    result = await db.execute(
        select(Project)
        .options(selectinload(Project.units))
        .where(Project.id == project_id, Project.builderId == current_user.builderId)
    )
    project = result.scalar_one_or_none()

    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    return {
        "id": project.id,
        "name": project.name,
        "location": project.location,
        "rera": project.rera,
        "description": project.description,
        "amenities": project.amenities or [],
        "builderId": project.builderId,
        "createdAt": project.createdAt.isoformat() if project.createdAt else None,
        "units": [
            {
                "id": u.id,
                "config": u.config,
                "floor": u.floor,
                "areaSqft": u.areaSqft,
                "priceMin": u.priceMin,
                "priceMax": u.priceMax,
                "status": u.status.value,
            }
            for u in (project.units or [])
        ],
    }
