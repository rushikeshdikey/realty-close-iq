"""Settings and configuration routes — DID numbers, webhook URLs, etc."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from app.database import get_db
from app.dependencies import get_current_user, require_admin
from app.models.agent import Agent
from app.models.did_number import DIDNumber
from app.schemas.did import DIDCreate, DIDUpdate, DIDResponse

router = APIRouter()


def _cuid() -> str:
    return "cl" + uuid.uuid4().hex[:23]


@router.get("/did-numbers", response_model=list[DIDResponse])
async def list_did_numbers(
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(require_admin),
):
    """List all DID numbers for the builder."""
    result = await db.execute(
        select(DIDNumber)
        .where(DIDNumber.builderId == current_user.builderId)
        .order_by(DIDNumber.createdAt.desc())
    )
    dids = result.scalars().all()
    
    return [
        DIDResponse(
            id=d.id,
            phoneNumber=d.phoneNumber,
            provider=d.provider,
            builderId=d.builderId,
            assignedAgentId=d.assignedAgentId,
            isActive=d.isActive,
            createdAt=d.createdAt,
        )
        for d in dids
    ]


@router.post("/did-numbers", response_model=DIDResponse, status_code=201)
async def create_did_number(
    body: DIDCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(require_admin),
):
    """Add a new DID number to the builder's account."""
    # Check if number already exists
    existing = await db.execute(
        select(DIDNumber).where(DIDNumber.phoneNumber == body.phoneNumber)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="DID number already exists")
    
    did = DIDNumber(
        id=_cuid(),
        phoneNumber=body.phoneNumber,
        provider=body.provider or "telnyx",
        builderId=current_user.builderId,
        assignedAgentId=None,
        isActive=True,
    )
    db.add(did)
    await db.commit()
    await db.refresh(did)
    
    return DIDResponse(
        id=did.id,
        phoneNumber=did.phoneNumber,
        provider=did.provider,
        builderId=did.builderId,
        assignedAgentId=did.assignedAgentId,
        isActive=did.isActive,
        createdAt=did.createdAt,
    )


@router.patch("/did-numbers/{did_id}", response_model=DIDResponse)
async def update_did_number(
    did_id: str,
    body: DIDUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(require_admin),
):
    """Update a DID number assignment or status."""
    result = await db.execute(
        select(DIDNumber).where(
            DIDNumber.id == did_id,
            DIDNumber.builderId == current_user.builderId,
        )
    )
    did = result.scalar_one_or_none()
    if not did:
        raise HTTPException(status_code=404, detail="DID number not found")
    
    if body.assignedAgentId is not None:
        # Verify agent exists and belongs to builder
        agent_result = await db.execute(
            select(Agent).where(
                Agent.id == body.assignedAgentId,
                Agent.builderId == current_user.builderId,
            )
        )
        if not agent_result.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Agent not found")
        did.assignedAgentId = body.assignedAgentId
    
    if body.isActive is not None:
        did.isActive = body.isActive
    
    await db.commit()
    await db.refresh(did)
    
    return DIDResponse(
        id=did.id,
        phoneNumber=did.phoneNumber,
        provider=did.provider,
        builderId=did.builderId,
        assignedAgentId=did.assignedAgentId,
        isActive=did.isActive,
        createdAt=did.createdAt,
    )


@router.delete("/did-numbers/{did_id}", status_code=204)
async def delete_did_number(
    did_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(require_admin),
):
    """Delete a DID number."""
    result = await db.execute(
        select(DIDNumber).where(
            DIDNumber.id == did_id,
            DIDNumber.builderId == current_user.builderId,
        )
    )
    did = result.scalar_one_or_none()
    if not did:
        raise HTTPException(status_code=404, detail="DID number not found")
    
    await db.delete(did)
    await db.commit()
