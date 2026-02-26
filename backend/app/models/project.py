from datetime import datetime

from sqlalchemy import String, DateTime, ForeignKey, func, ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Project(Base):
    __tablename__ = "Project"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String, nullable=False)
    location: Mapped[str] = mapped_column(String, nullable=False)
    rera: Mapped[str | None] = mapped_column(String, nullable=True)
    description: Mapped[str | None] = mapped_column(String, nullable=True)
    amenities: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    builderId: Mapped[str] = mapped_column(String, ForeignKey("Builder.id"), nullable=False)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    builder = relationship("Builder", back_populates="projects")
    units = relationship("Unit", back_populates="project")
    scripts = relationship("Script", back_populates="project")
    leads = relationship("Lead", back_populates="project")
