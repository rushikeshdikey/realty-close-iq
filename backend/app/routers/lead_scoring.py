"""Lead scoring routes."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user, require_admin
from app.models.agent import Agent
from app.services.lead_scoring_service import (
    score_lead, bulk_score_leads, get_lead_score_breakdown,
)

router = APIRouter()


@router.post("/{lead_id}/score")
async def score_single_lead(
    lead_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Score a single lead and return the score."""
    try:
        score = await score_lead(db, lead_id)
        return {"leadId": lead_id, "score": score}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/{lead_id}/score")
async def get_score_breakdown(
    lead_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """Get detailed score breakdown for a lead."""
    try:
        return await get_lead_score_breakdown(db, lead_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/bulk-score")
async def bulk_score(
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(require_admin),
):
    """Score all active leads for the builder. Admin only."""
    count = await bulk_score_leads(db, current_user.builderId)
    return {"scored": count, "builderId": current_user.builderId}
