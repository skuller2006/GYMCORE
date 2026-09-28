from sqlalchemy import Column, String, Boolean, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Trainer(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "trainers"

    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    specialization = Column(String(255), nullable=True)
    bio = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    # Relationships
    user = relationship("User", lazy="joined")
    members = relationship("Member", back_populates="trainer", lazy="noload")
    workout_plans = relationship("WorkoutPlan", back_populates="trainer", lazy="noload")
