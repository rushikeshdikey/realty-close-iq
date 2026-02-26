from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.schemas.auth import LoginRequest, TokenResponse, UserInfo
from app.services.auth_service import verify_password, create_access_token

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Agent).where(Agent.email == body.email))
    agent = result.scalar_one_or_none()

    if not agent or not verify_password(body.password, agent.passwordHash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token({
        "id": agent.id,
        "sub": agent.id,
        "email": agent.email,
        "name": agent.name,
        "role": agent.role.value,
        "builderId": agent.builderId,
    })

    return TokenResponse(
        access_token=token,
        user=UserInfo(
            id=agent.id,
            name=agent.name,
            email=agent.email,
            role=agent.role.value,
            builderId=agent.builderId,
        ),
    )
