"""Schemas for bulk lead imports"""

from pydantic import BaseModel, Field, field_validator, EmailStr
from typing import Optional, List
from enum import Enum


class LeadSourceEnum(str, Enum):
    MAGICBRICKS = "MAGICBRICKS"
    NINETYNINE = "NINETYNINE"
    HOUSING = "HOUSING"
    WALKIN = "WALKIN"
    REFERRAL = "REFERRAL"
    META = "META"
    OTHER = "OTHER"


class BulkLeadRow(BaseModel):
    """Single lead row from bulk import"""
    name: str = Field(..., min_length=1, max_length=255)
    phone: str = Field(..., min_length=10, max_length=20)
    email: Optional[str] = None
    source: LeadSourceEnum = LeadSourceEnum.OTHER
    budget: Optional[float] = None
    configPref: Optional[str] = None
    language: str = "hi-IN"
    notes: Optional[str] = None
    projectId: Optional[str] = None
    agentId: Optional[str] = None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        # Remove spaces, hyphens, etc and validate it contains at least 10 digits
        cleaned = "".join(filter(str.isdigit, v))
        if len(cleaned) < 10:
            raise ValueError("Phone must contain at least 10 digits")
        return cleaned

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        v = v.strip()
        if not v:
            return None
        # Simple email validation
        if "@" not in v or "." not in v:
            raise ValueError("Invalid email format")
        return v

    @field_validator("budget")
    @classmethod
    def validate_budget(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and v < 0:
            raise ValueError("Budget cannot be negative")
        return v


class BulkImportRequest(BaseModel):
    """Request for bulk import with parsed data"""
    leads: List[BulkLeadRow] = Field(..., min_items=1, max_items=10000)
    projectId: Optional[str] = None  # Default projectId if provided
    agentId: Optional[str] = None  # Default agentId if provided


class BulkImportResponse(BaseModel):
    """Response from bulk import"""
    success: int
    failed: int
    total: int
    errors: List[dict] = []  # List of {row_index: int, error: str}
    createdLeadIds: List[str] = []


class ParsedRowPreview(BaseModel):
    """Preview of a parsed row (before validation)"""
    rowIndex: int
    data: dict
    errors: Optional[List[str]] = None  # Validation errors
