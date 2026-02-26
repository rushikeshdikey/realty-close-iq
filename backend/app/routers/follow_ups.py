from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.follow_up import FollowUp
from app.models.lead import Lead
from app.models.enums import Role

router = APIRouter()


@router.get("")
async def list_follow_ups(
    done: bool | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    query = (
        select(FollowUp)
        .join(Lead, FollowUp.leadId == Lead.id)
        .where(Lead.builderId == current_user.builderId)
    )

    if current_user.role != Role.BUILDER_ADMIN:
        query = query.where(Lead.agentId == current_user.id)
    if done is not None:
        query = query.where(FollowUp.done == done)

    query = query.order_by(FollowUp.dueAt.asc())
    result = await db.execute(query)
    follow_ups = result.scalars().all()

    return [
        {
            "id": fu.id,
            "leadId": fu.leadId,
            "dueAt": fu.dueAt.isoformat() if fu.dueAt else None,
            "type": fu.type.value,
            "message": fu.message,
            "language": fu.language,
            "done": fu.done,
            "createdAt": fu.createdAt.isoformat() if fu.createdAt else None,
        }
        for fu in follow_ups
    ]
