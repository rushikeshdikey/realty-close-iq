from sqlalchemy import String, Integer, Float, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.enums import UnitStatus, UNIT_STATUS_ENUM


class Unit(Base):
    __tablename__ = "Unit"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    config: Mapped[str] = mapped_column(String, nullable=False)
    floor: Mapped[int | None] = mapped_column(Integer, nullable=True)
    areaSqft: Mapped[float] = mapped_column(Float, nullable=False)
    priceMin: Mapped[float] = mapped_column(Float, nullable=False)
    priceMax: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[UnitStatus] = mapped_column(UNIT_STATUS_ENUM, default=UnitStatus.AVAILABLE)
    projectId: Mapped[str] = mapped_column(String, ForeignKey("Project.id"), nullable=False)

    project = relationship("Project", back_populates="units")
