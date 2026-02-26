from datetime import datetime
from pydantic import BaseModel
from app.models.enums import FollowUpType


class FollowUpCreate(BaseModel):
    leadId: str
    dueAt: datetime
    type: FollowUpType
    message: str | None = None
    language: str | None = None


class FollowUpResponse(BaseModel):
    id: str
    leadId: str
    dueAt: datetime
    type: FollowUpType
    message: str | None
    language: str | None
    done: bool
    createdAt: datetime
    model_config = {"from_attributes": True}
