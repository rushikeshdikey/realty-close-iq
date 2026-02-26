from datetime import datetime

from sqlalchemy import String, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.enums import Role, ROLE_ENUM


class Agent(Base):
    __tablename__ = "Agent"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String, nullable=False)
    email: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    passwordHash: Mapped[str] = mapped_column(String, nullable=False)
    phone: Mapped[str] = mapped_column(String, nullable=False)
    language: Mapped[str] = mapped_column(String, default="hi-IN")
    role: Mapped[Role] = mapped_column(ROLE_ENUM, default=Role.AGENT)
    builderId: Mapped[str] = mapped_column(String, ForeignKey("Builder.id"), nullable=False)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    builder = relationship("Builder", back_populates="agents")
    leads = relationship("Lead", back_populates="agent")
    callSessions = relationship("CallSession", back_populates="agent")
    did_numbers = relationship("DIDNumber", back_populates="assigned_agent")
