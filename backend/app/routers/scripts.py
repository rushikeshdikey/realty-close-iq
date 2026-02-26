from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.script import Script
from app.schemas.script import ScriptCreate

router = APIRouter()


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


@router.get("")
async def list_scripts(
    projectId: str | None = Query(None),
    type: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    query = select(Script)

    if projectId:
        query = query.where((Script.projectId == projectId) | (Script.isGlobal == True))
    if type:
        query = query.where(Script.type == type)

    query = query.order_by(Script.useCount.desc())
    result = await db.execute(query)
    scripts = result.scalars().all()

    return [
        {
            "id": s.id,
            "type": s.type.value,
            "trigger": s.trigger,
            "title": s.title,
            "content": s.content,
            "projectId": s.projectId,
            "isGlobal": s.isGlobal,
            "useCount": s.useCount,
            "rating": s.rating,
            "createdAt": s.createdAt.isoformat() if s.createdAt else None,
        }
        for s in scripts
    ]


@router.post("", status_code=201)
async def create_script(
    body: ScriptCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    script = Script(
        id=_cuid(),
        type=body.type,
        trigger=body.trigger,
        title=body.title,
        content=body.content,
        projectId=body.projectId,
        isGlobal=body.isGlobal,
    )
    db.add(script)
    await db.flush()

    return {
        "id": script.id,
        "type": script.type.value,
        "trigger": script.trigger,
        "title": script.title,
        "content": script.content,
        "projectId": script.projectId,
        "isGlobal": script.isGlobal,
        "useCount": script.useCount,
        "rating": script.rating,
        "createdAt": script.createdAt.isoformat() if script.createdAt else None,
    }
