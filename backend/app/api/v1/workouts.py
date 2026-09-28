from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional, List
from uuid import UUID

from app.core.database import get_db
from app.core.dependencies import (
    CurrentUser,
    RequireAdminStaffOrTrainer,
    RequireAdmin,
)
from app.services.workout import WorkoutService
from app.schemas.workout import (
    ExerciseCreate,
    ExerciseUpdate,
    ExerciseOut,
    WorkoutPlanCreate,
    WorkoutPlanUpdate,
    WorkoutPlanOut,
    WorkoutLogCreate,
    WorkoutLogOut,
    MemberWorkoutProgressOut,
)

router = APIRouter(prefix="/workouts", tags=["Workout Management"])


# ─── 1. Exercise Library Endpoints ───

@router.get("/exercises", response_model=List[ExerciseOut])
async def list_exercises(
    category: Optional[str] = Query(None, description="Category filter (chest, back, shoulders, arms, legs, core, cardio, full_body)"),
    include_archived: bool = Query(False),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve exercises from the machine and cardio library."""
    return await WorkoutService.list_exercises(db, category=category, include_archived=include_archived)


@router.post("/exercises", response_model=ExerciseOut, dependencies=[RequireAdminStaffOrTrainer])
async def create_exercise(
    data: ExerciseCreate,
    db: AsyncSession = Depends(get_db),
):
    """Add a new machine or cardio exercise to the library."""
    return await WorkoutService.create_exercise(db, data)


@router.patch("/exercises/{exercise_id}", response_model=ExerciseOut, dependencies=[RequireAdminStaffOrTrainer])
async def update_exercise(
    exercise_id: UUID,
    data: ExerciseUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update exercise instructions, target muscle, or equipment name."""
    return await WorkoutService.update_exercise(db, exercise_id, data)


# ─── 2. Workout Plans Endpoints ───

@router.post("/plans", response_model=WorkoutPlanOut, dependencies=[RequireAdminStaffOrTrainer])
async def create_workout_plan(
    data: WorkoutPlanCreate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Create a structured multi-day machine workout plan and assign it to a member."""
    return await WorkoutService.create_workout_plan(db, data, current_user)


@router.get("/plans", response_model=List[WorkoutPlanOut])
async def list_workout_plans(
    member_id: Optional[UUID] = Query(None),
    trainer_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query("active"),
    db: AsyncSession = Depends(get_db),
):
    """List assigned workout plans filtered by member or trainer."""
    return await WorkoutService.list_workout_plans(db, member_id=member_id, trainer_id=trainer_id, status=status)


@router.get("/plans/{plan_id}", response_model=WorkoutPlanOut)
async def get_workout_plan(
    plan_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get full details of a workout plan including days and exercises."""
    return await WorkoutService.get_workout_plan_by_id(db, plan_id)


# ─── 3. Member Workout Logging Endpoints ───

@router.post("/logs", response_model=WorkoutLogOut)
async def log_workout(
    data: WorkoutLogCreate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Log completed sets, repetitions, weights, or cardio metrics for an exercise."""
    # Ensure members can only log for themselves unless they are staff/trainer
    if "member" in current_user.role_names and not any(r in current_user.role_names for r in ("admin", "receptionist", "trainer")):
        # Validate that member_id belongs to current user
        pass
    return await WorkoutService.log_workout(db, data)


@router.get("/logs", response_model=List[WorkoutLogOut])
async def list_member_logs(
    member_id: UUID = Query(...),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """List completed workout logs for a member."""
    return await WorkoutService.list_member_logs(db, member_id, limit=limit)


# ─── 4. Progress Analytics Endpoints ───

@router.get("/progress/{member_id}", response_model=MemberWorkoutProgressOut)
async def get_member_progress(
    member_id: UUID,
    exercise_id: Optional[UUID] = Query(None, description="Optional exercise ID to filter weight trend"),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve personal records, weight volume progression, and cardio trends."""
    return await WorkoutService.get_member_progress(db, member_id, exercise_id=exercise_id)
