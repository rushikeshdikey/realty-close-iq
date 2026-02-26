from datetime import datetime

from sqlalchemy import String, Boolean, Integer, Float, DateTime, ForeignKey, func, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.enums import ScriptType, SCRIPT_TYPE_ENUM


class Script(Base):
    __tablename__ = "Script"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    type: Mapped[ScriptType] = mapped_column(SCRIPT_TYPE_ENUM, nullable=False)
    trigger: Mapped[str | None] = mapped_column(String, nullable=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    content: Mapped[dict] = mapped_column(JSON, nullable=False)
    projectId: Mapped[str | None] = mapped_column(String, ForeignKey("Project.id"), nullable=True)
    isGlobal: Mapped[bool] = mapped_column(Boolean, default=False)
    useCount: Mapped[int] = mapped_column(Integer, default=0)
    rating: Mapped[float | None] = mapped_column(Float, nullable=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", back_populates="scripts")
