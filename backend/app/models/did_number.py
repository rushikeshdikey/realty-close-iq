from datetime import datetime

from sqlalchemy import String, Boolean, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class DIDNumber(Base):
    __tablename__ = "DIDNumber"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    phoneNumber: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    provider: Mapped[str] = mapped_column(String, nullable=False)
    builderId: Mapped[str] = mapped_column(String, ForeignKey("Builder.id"), nullable=False)
    assignedAgentId: Mapped[str | None] = mapped_column(String, ForeignKey("Agent.id"), nullable=True)
    isActive: Mapped[bool] = mapped_column(Boolean, default=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    builder = relationship("Builder", back_populates="did_numbers")
    assigned_agent = relationship("Agent", back_populates="did_numbers")
