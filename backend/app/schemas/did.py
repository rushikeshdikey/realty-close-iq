"""Schemas for DID number management."""

from datetime import datetime
from pydantic import BaseModel, Field


class DIDCreate(BaseModel):
    """Request to add a new DID number."""
    phoneNumber: str = Field(..., description="Phone number in E.164 format")
    provider: str | None = Field(default="telnyx", description="Telephony provider")


class DIDUpdate(BaseModel):
    """Request to update DID number assignment."""
    assignedAgentId: str | None = Field(None, description="ID of agent to assign to")
    isActive: bool | None = Field(None, description="Whether DID is active")


class DIDResponse(BaseModel):
    """Response model for DID number."""
    id: str
    phoneNumber: str
    provider: str
    builderId: str
    assignedAgentId: str | None
    isActive: bool
    createdAt: datetime
    
    model_config = {"from_attributes": True}
