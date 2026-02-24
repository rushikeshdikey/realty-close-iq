from datetime import datetime
from pydantic import BaseModel
from app.models.enums import ScriptType


class ScriptCreate(BaseModel):
    type: ScriptType
    trigger: str | None = None
    title: str
    content: dict
    projectId: str | None = None
    isGlobal: bool = False


class ScriptResponse(BaseModel):
    id: str
    type: ScriptType
    trigger: str | None
    title: str
    content: dict
    projectId: str | None
    isGlobal: bool
    useCount: int
    rating: float | None
    createdAt: datetime
    model_config = {"from_attributes": True}
