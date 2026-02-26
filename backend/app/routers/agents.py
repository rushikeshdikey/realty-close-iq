from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from app.database import get_db
from app.dependencies import get_current_user, require_admin
from app.models.agent import Agent
from app.models.enums import Role
from app.schemas.agent import AgentCreate
from app.services.auth_service import hash_password

router = APIRouter()


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


@router.get("")
async def list_agents(
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(require_admin),
):
    result = await db.execute(
        select(Agent)
        .where(Agent.builderId == current_user.builderId)
        .order_by(Agent.createdAt.desc())
    )
    agents = result.scalars().all()

    return [
        {
            "id": a.id,
            "name": a.name,
            "email": a.email,
            "phone": a.phone,
            "language": a.language,
            "role": a.role.value,
            "builderId": a.builderId,
            "createdAt": a.createdAt.isoformat() if a.createdAt else None,
        }
        for a in agents
    ]


@router.post("", status_code=201)
async def create_agent(
    body: AgentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(require_admin),
):
    # Check if email already exists
    existing = await db.execute(select(Agent).where(Agent.email == body.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already in use")

    agent = Agent(
        id=_cuid(),
        name=body.name,
        email=body.email,
        passwordHash=hash_password(body.password),
        phone=body.phone,
        language=body.language,
        role=Role(body.role) if body.role else Role.AGENT,
        builderId=current_user.builderId,
    )
    db.add(agent)
    await db.flush()

    return {
        "id": agent.id,
        "name": agent.name,
        "email": agent.email,
        "phone": agent.phone,
        "language": agent.language,
        "role": agent.role.value,
        "builderId": agent.builderId,
        "createdAt": agent.createdAt.isoformat() if agent.createdAt else None,
    }
