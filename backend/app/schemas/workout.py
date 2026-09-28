from pydantic import BaseModel, Field
from typing import Optional, List
from uuid import UUID
from datetime import date, datetime
from decimal import Decimal


# ─── Exercise Schemas ───

class ExerciseBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    category: str = Field(..., pattern="^(chest|back|shoulders|arms|legs|core|cardio|full_body)$")
    description: Optional[str] = None
    target_muscle_group: Optional[str] = None
    instructions: Optional[str] = None
    image_url: Optional[str] = None
    equipment_name: Optional[str] = Field(None, description="Machine/equipment name as descriptive metadata only")
    difficulty_level: str = Field(default="beginner", pattern="^(beginner|intermediate|advanced)$")
    safety_instructions: Optional[str] = None


class ExerciseCreate(ExerciseBase):
    pass


class ExerciseUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    category: Optional[str] = None
    description: Optional[str] = None
    target_muscle_group: Optional[str] = None
    instructions: Optional[str] = None
    image_url: Optional[str] = None
    equipment_name: Optional[str] = None
    difficulty_level: Optional[str] = None
    safety_instructions: Optional[str] = None
    is_archived: Optional[bool] = None


class ExerciseOut(ExerciseBase):
    id: UUID
    is_archived: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# ─── Workout Plan Schemas ───

class WorkoutPlanExerciseCreate(BaseModel):
    exercise_id: UUID
    order_index: int = 1
    sets: int = Field(default=3, ge=1)
    target_reps: Optional[int] = None
    target_duration_seconds: Optional[int] = None
    target_weight_kg: Optional[Decimal] = None
    rest_period_seconds: int = 60
    trainer_notes: Optional[str] = None


class WorkoutPlanExerciseOut(BaseModel):
    id: UUID
    plan_day_id: UUID
    exercise_id: UUID
    order_index: int
    sets: int
    target_reps: Optional[int] = None
    target_duration_seconds: Optional[int] = None
    target_weight_kg: Optional[Decimal] = None
    rest_period_seconds: int
    trainer_notes: Optional[str] = None
    exercise: Optional[ExerciseOut] = None

    model_config = {"from_attributes": True}


class WorkoutPlanDayCreate(BaseModel):
    day_name: str = Field(..., min_length=1, max_length=100)
    day_number: int = Field(..., ge=1, le=7)
    exercises: List[WorkoutPlanExerciseCreate] = []


class WorkoutPlanDayOut(BaseModel):
    id: UUID
    plan_id: UUID
    day_name: str
    day_number: int
    exercises: List[WorkoutPlanExerciseOut] = []

    model_config = {"from_attributes": True}


class WorkoutPlanCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    member_id: UUID
    trainer_id: Optional[UUID] = None
    goal: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    days_per_week: int = Field(default=3, ge=1, le=7)
    notes: Optional[str] = None
    days: List[WorkoutPlanDayCreate] = []


class WorkoutPlanUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    goal: Optional[str] = None
    status: Optional[str] = Field(None, pattern="^(active|completed|archived)$")
    days_per_week: Optional[int] = Field(None, ge=1, le=7)
    notes: Optional[str] = None


class WorkoutPlanOut(BaseModel):
    id: UUID
    name: str
    member_id: UUID
    trainer_id: Optional[UUID] = None
    goal: Optional[str] = None
    start_date: date
    end_date: Optional[date] = None
    days_per_week: int
    status: str
    notes: Optional[str] = None
    created_at: datetime
    member_name: Optional[str] = None
    trainer_name: Optional[str] = None
    days: List[WorkoutPlanDayOut] = []

    model_config = {"from_attributes": True}


# ─── Workout Logging Schemas ───

class WorkoutLogSetCreate(BaseModel):
    set_number: int = Field(..., ge=1)
    reps: Optional[int] = None
    weight_kg: Optional[Decimal] = None
    duration_seconds: Optional[int] = None
    distance_meters: Optional[int] = None
    incline: Optional[Decimal] = None
    resistance: Optional[Decimal] = None


class WorkoutLogSetOut(BaseModel):
    id: UUID
    set_number: int
    reps: Optional[int] = None
    weight_kg: Optional[Decimal] = None
    duration_seconds: Optional[int] = None
    distance_meters: Optional[int] = None
    incline: Optional[Decimal] = None
    resistance: Optional[Decimal] = None

    model_config = {"from_attributes": True}


class WorkoutLogCreate(BaseModel):
    member_id: UUID
    plan_id: Optional[UUID] = None
    exercise_id: UUID
    log_date: Optional[date] = None
    notes: Optional[str] = None
    sets: List[WorkoutLogSetCreate] = []


class WorkoutLogOut(BaseModel):
    id: UUID
    member_id: UUID
    plan_id: Optional[UUID] = None
    exercise_id: UUID
    log_date: date
    notes: Optional[str] = None
    created_at: datetime
    exercise_name: Optional[str] = None
    equipment_name: Optional[str] = None
    category: Optional[str] = None
    sets: List[WorkoutLogSetOut] = []

    model_config = {"from_attributes": True}


# ─── Progress Analytics Schemas ───

class WeightProgressionPoint(BaseModel):
    date: date
    max_weight_kg: Decimal
    reps: Optional[int] = None


class CardioProgressionPoint(BaseModel):
    date: date
    duration_minutes: float
    distance_km: Optional[float] = None


class PersonalRecord(BaseModel):
    exercise_id: UUID
    exercise_name: str
    category: str
    max_weight_kg: Optional[Decimal] = None
    max_reps: Optional[int] = None
    achieved_date: Optional[date] = None


class MemberWorkoutProgressOut(BaseModel):
    member_id: UUID
    total_sessions_logged: int
    personal_records: List[PersonalRecord] = []
    recent_logs: List[WorkoutLogOut] = []
    exercise_weight_trends: List[WeightProgressionPoint] = []
    cardio_trends: List[CardioProgressionPoint] = []
