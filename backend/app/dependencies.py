from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models.agent import Agent
from app.models.enums import Role

security = HTTPBearer()
settings = get_settings()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> Agent:
    """Decode JWT token (compatible with NextAuth JWTs and our own)."""
    token = credentials.credentials
    try:
        payload = jwt.decode(
            token,
            settings.NEXTAUTH_SECRET,
            algorithms=[settings.JWT_ALGORITHM],
            options={"verify_aud": False},
        )
        # NextAuth stores user data in nested "sub" or flat "id"
        agent_id = payload.get("id") or payload.get("sub")
        if not agent_id:
            raise HTTPException(status_code=401, detail="Invalid token payload")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    result = await db.execute(select(Agent).where(Agent.id == agent_id))
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=401, detail="User not found")
    return agent


async def require_admin(
    current_user: Agent = Depends(get_current_user),
) -> Agent:
    if current_user.role != Role.BUILDER_ADMIN:
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user
