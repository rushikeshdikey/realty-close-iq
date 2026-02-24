from datetime import datetime
from pydantic import BaseModel


class ProjectCreate(BaseModel):
    name: str
    location: str
    rera: str | None = None
    description: str | None = None
    amenities: list[str] = []


class UnitResponse(BaseModel):
    id: str
    config: str
    floor: int | None
    areaSqft: float
    priceMin: float
    priceMax: float
    status: str
    model_config = {"from_attributes": True}


class ProjectResponse(BaseModel):
    id: str
    name: str
    location: str
    rera: str | None
    description: str | None
    amenities: list[str]
    builderId: str
    createdAt: datetime
    units: list[UnitResponse] = []
    model_config = {"from_attributes": True}


class ProjectListResponse(BaseModel):
    id: str
    name: str
    location: str
    rera: str | None
    amenities: list[str]
    builderId: str
    createdAt: datetime
    _count_units: int = 0
    model_config = {"from_attributes": True}
