from datetime import datetime
from pydantic import BaseModel
from app.models.enums import LeadSource, LeadStatus


class LeadCreate(BaseModel):
    name: str
    phone: str
    email: str | None = None
    source: LeadSource = LeadSource.OTHER
    budget: float | None = None
    configPref: str | None = None
    language: str = "hi-IN"
    notes: str | None = None
    projectId: str | None = None
    agentId: str | None = None


class LeadUpdate(BaseModel):
    name: str | None = None
    phone: str | None = None
    email: str | None = None
    source: LeadSource | None = None
    budget: float | None = None
    configPref: str | None = None
    language: str | None = None
    notes: str | None = None
    status: LeadStatus | None = None
    projectId: str | None = None
    agentId: str | None = None


class LeadStageUpdate(BaseModel):
    status: LeadStatus


class LeadResponse(BaseModel):
    id: str
    name: str
    phone: str
    email: str | None
    source: LeadSource
    budget: float | None
    configPref: str | None
    language: str
    notes: str | None
    status: LeadStatus
    builderId: str
    projectId: str | None
    agentId: str | None
    createdAt: datetime
    updatedAt: datetime

    # Nested (optional, populated when included)
    project: "ProjectMinimal | None" = None
    agent: "AgentMinimal | None" = None

    model_config = {"from_attributes": True}


class ProjectMinimal(BaseModel):
    id: str
    name: str
    model_config = {"from_attributes": True}


class AgentMinimal(BaseModel):
    id: str
    name: str
    model_config = {"from_attributes": True}
