from sqlalchemy import Column, String, Boolean, ForeignKey, Text, Integer, Date, Numeric
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Exercise(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "exercises"

    name = Column(String(255), nullable=False, index=True)
    # Category: chest, back, shoulders, arms, legs, core, cardio, full_body
    category = Column(String(50), nullable=False, index=True)
    description = Column(Text, nullable=True)
    target_muscle_group = Column(String(100), nullable=True)
    instructions = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=True)
    # Equipment/machine name — descriptive metadata only, NOT inventory tracking
    equipment_name = Column(String(255), nullable=True)
    # Difficulty: beginner, intermediate, advanced
    difficulty_level = Column(String(20), default="beginner", nullable=False)
    safety_instructions = Column(Text, nullable=True)
    is_archived = Column(Boolean, default=False, nullable=False)

    # Relationships
    plan_exercises = relationship("WorkoutPlanExercise", back_populates="exercise", lazy="noload")


class WorkoutPlan(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workout_plans"

    name = Column(String(255), nullable=False)
    member_id = Column(UUID(as_uuid=True), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True)
    trainer_id = Column(UUID(as_uuid=True), ForeignKey("trainers.id", ondelete="SET NULL"), nullable=True)
    goal = Column(Text, nullable=True)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=True)
    days_per_week = Column(Integer, default=3, nullable=False)
    # Status: active, completed, archived
    status = Column(String(20), default="active", nullable=False, index=True)
    notes = Column(Text, nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    member = relationship("Member", back_populates="workout_plans", lazy="joined")
    trainer = relationship("Trainer", back_populates="workout_plans", lazy="joined")
    days = relationship("WorkoutPlanDay", back_populates="plan", lazy="selectin",
                       cascade="all, delete-orphan", order_by="WorkoutPlanDay.day_number")


class WorkoutPlanDay(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workout_plan_days"

    plan_id = Column(UUID(as_uuid=True), ForeignKey("workout_plans.id", ondelete="CASCADE"), nullable=False, index=True)
    day_name = Column(String(100), nullable=False)  # e.g., 'Day 1 - Push', 'Monday'
    day_number = Column(Integer, nullable=False)

    # Relationships
    plan = relationship("WorkoutPlan", back_populates="days")
    exercises = relationship("WorkoutPlanExercise", back_populates="plan_day", lazy="selectin",
                            cascade="all, delete-orphan", order_by="WorkoutPlanExercise.order_index")


class WorkoutPlanExercise(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workout_plan_exercises"

    plan_day_id = Column(UUID(as_uuid=True), ForeignKey("workout_plan_days.id", ondelete="CASCADE"), nullable=False, index=True)
    exercise_id = Column(UUID(as_uuid=True), ForeignKey("exercises.id", ondelete="RESTRICT"), nullable=False)
    order_index = Column(Integer, nullable=False)
    sets = Column(Integer, default=3, nullable=False)
    target_reps = Column(Integer, nullable=True)
    target_duration_seconds = Column(Integer, nullable=True)  # For cardio
    target_weight_kg = Column(Numeric(8, 2), nullable=True)
    rest_period_seconds = Column(Integer, default=60, nullable=False)
    trainer_notes = Column(Text, nullable=True)

    # Relationships
    plan_day = relationship("WorkoutPlanDay", back_populates="exercises")
    exercise = relationship("Exercise", back_populates="plan_exercises", lazy="joined")


class WorkoutLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workout_logs"

    member_id = Column(UUID(as_uuid=True), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True)
    plan_id = Column(UUID(as_uuid=True), ForeignKey("workout_plans.id", ondelete="SET NULL"), nullable=True)
    exercise_id = Column(UUID(as_uuid=True), ForeignKey("exercises.id", ondelete="RESTRICT"), nullable=False)
    log_date = Column(Date, nullable=False, index=True)
    notes = Column(Text, nullable=True)

    # Relationships
    member = relationship("Member", back_populates="workout_logs")
    plan = relationship("WorkoutPlan", lazy="joined")
    exercise = relationship("Exercise", lazy="joined")
    sets = relationship("WorkoutLogSet", back_populates="log", lazy="selectin",
                       cascade="all, delete-orphan", order_by="WorkoutLogSet.set_number")


class WorkoutLogSet(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workout_log_sets"

    log_id = Column(UUID(as_uuid=True), ForeignKey("workout_logs.id", ondelete="CASCADE"), nullable=False, index=True)
    set_number = Column(Integer, nullable=False)
    reps = Column(Integer, nullable=True)
    weight_kg = Column(Numeric(8, 2), nullable=True)
    duration_seconds = Column(Integer, nullable=True)
    distance_meters = Column(Integer, nullable=True)
    incline = Column(Numeric(5, 2), nullable=True)
    resistance = Column(Numeric(5, 2), nullable=True)

    # Relationships
    log = relationship("WorkoutLog", back_populates="sets")
