from datetime import datetime

from sqlalchemy import String, Boolean, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.enums import FollowUpType, FOLLOW_UP_TYPE_ENUM


class FollowUp(Base):
    __tablename__ = "FollowUp"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    leadId: Mapped[str] = mapped_column(String, ForeignKey("Lead.id"), nullable=False)
    dueAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    type: Mapped[FollowUpType] = mapped_column(FOLLOW_UP_TYPE_ENUM, nullable=False)
    message: Mapped[str | None] = mapped_column(String, nullable=True)
    language: Mapped[str | None] = mapped_column(String, nullable=True)
    done: Mapped[bool] = mapped_column(Boolean, default=False)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    lead = relationship("Lead", back_populates="followUps")
