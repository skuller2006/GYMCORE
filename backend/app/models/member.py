from sqlalchemy import Column, String, Boolean, Date, ForeignKey, Text, Integer, Sequence
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


member_code_seq = Sequence("member_code_seq", start=1)


class Member(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "members"

    # Portal login (optional - created when member gets portal access)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), unique=True, nullable=True)

    # Auto-generated member code like GYM-0001
    member_code = Column(String(20), unique=True, nullable=False, index=True)

    # Personal information
    full_name = Column(String(255), nullable=False, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(20), unique=True, nullable=False, index=True)
    date_of_birth = Column(Date, nullable=True)
    gender = Column(String(20), nullable=True)  # male, female, other, prefer_not_to_say
    profile_photo_url = Column(String(500), nullable=True)

    # Address
    address = Column(Text, nullable=True)

    # Emergency contact
    emergency_contact_name = Column(String(255), nullable=True)
    emergency_contact_phone = Column(String(20), nullable=True)

    # Registration
    registration_date = Column(Date, nullable=False)

    # Fitness
    fitness_goals = Column(Text, nullable=True)
    medical_notes = Column(Text, nullable=True)  # Restricted to authorized staff

    # Trainer assignment
    assigned_trainer_id = Column(UUID(as_uuid=True), ForeignKey("trainers.id", ondelete="SET NULL"), nullable=True)

    # Status
    status = Column(String(20), default="active", nullable=False, index=True)  # active, inactive, archived
    is_archived = Column(Boolean, default=False, nullable=False, index=True)

    # Created by staff
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    user = relationship("User", foreign_keys=[user_id], lazy="joined")
    trainer = relationship("Trainer", back_populates="members", lazy="joined")
    subscriptions = relationship("Subscription", back_populates="member", lazy="noload", order_by="Subscription.created_at.desc()")
    payments = relationship("Payment", back_populates="member", lazy="noload")
    workout_plans = relationship("WorkoutPlan", back_populates="member", lazy="noload")
    workout_logs = relationship("WorkoutLog", back_populates="member", lazy="noload")
    invoices = relationship("Invoice", back_populates="member", lazy="noload")
