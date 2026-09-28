from typing import Optional, List, Tuple, Dict
from uuid import UUID
from datetime import date, datetime, timedelta
from decimal import Decimal
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, and_
from sqlalchemy.orm import selectinload
from fastapi import HTTPException, status

from app.models.workout import (
    Exercise,
    WorkoutPlan,
    WorkoutPlanDay,
    WorkoutPlanExercise,
    WorkoutLog,
    WorkoutLogSet,
)
from app.models.member import Member
from app.models.trainer import Trainer
from app.models.user import User
from app.schemas.workout import (
    ExerciseCreate,
    ExerciseUpdate,
    ExerciseOut,
    WorkoutPlanCreate,
    WorkoutPlanUpdate,
    WorkoutPlanOut,
    WorkoutPlanDayOut,
    WorkoutPlanExerciseOut,
    WorkoutLogCreate,
    WorkoutLogOut,
    WorkoutLogSetOut,
    MemberWorkoutProgressOut,
    PersonalRecord,
    WeightProgressionPoint,
    CardioProgressionPoint,
)


class WorkoutService:
    # ─── 1. Exercise Library Management ───

    @staticmethod
    async def create_exercise(db: AsyncSession, data: ExerciseCreate) -> ExerciseOut:
        exercise = Exercise(
            name=data.name,
            category=data.category,
            description=data.description,
            target_muscle_group=data.target_muscle_group,
            instructions=data.instructions,
            image_url=data.image_url,
            equipment_name=data.equipment_name,
            difficulty_level=data.difficulty_level,
            safety_instructions=data.safety_instructions,
            is_archived=False,
        )
        db.add(exercise)
        await db.commit()
        await db.refresh(exercise)
        return ExerciseOut.model_validate(exercise)

    @staticmethod
    async def list_exercises(
        db: AsyncSession,
        category: Optional[str] = None,
        include_archived: bool = False,
    ) -> List[ExerciseOut]:
        stmt = select(Exercise).order_by(Exercise.category, Exercise.name)
        if not include_archived:
            stmt = stmt.where(Exercise.is_archived == False)
        if category and category != "all":
            stmt = stmt.where(Exercise.category == category)

        res = await db.execute(stmt)
        return [ExerciseOut.model_validate(e) for e in res.scalars().all()]

    @staticmethod
    async def get_exercise_by_id(db: AsyncSession, exercise_id: UUID) -> Exercise:
        stmt = select(Exercise).where(Exercise.id == exercise_id)
        res = await db.execute(stmt)
        exercise = res.scalar_one_or_none()
        if not exercise:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found.")
        return exercise

    @classmethod
    async def update_exercise(
        cls,
        db: AsyncSession,
        exercise_id: UUID,
        data: ExerciseUpdate,
    ) -> ExerciseOut:
        exercise = await cls.get_exercise_by_id(db, exercise_id)
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(exercise, field, value)
        db.add(exercise)
        await db.commit()
        await db.refresh(exercise)
        return ExerciseOut.model_validate(exercise)

    # ─── 2. Workout Plan Builder & Assignment ───

    @classmethod
    async def create_workout_plan(
        cls,
        db: AsyncSession,
        data: WorkoutPlanCreate,
        current_user: User,
    ) -> WorkoutPlanOut:
        """Create a multi-day workout plan containing scheduled exercises and set configurations."""
        # Validate member
        stmt = select(Member).where(Member.id == data.member_id, Member.is_archived == False)
        member = (await db.execute(stmt)).scalar_one_or_none()
        if not member:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active member not found.")

        # Create parent plan
        plan = WorkoutPlan(
            name=data.name,
            member_id=member.id,
            trainer_id=data.trainer_id or member.assigned_trainer_id,
            goal=data.goal or member.fitness_goals,
            start_date=data.start_date or date.today(),
            end_date=data.end_date,
            days_per_week=data.days_per_week,
            status="active",
            notes=data.notes,
            created_by=current_user.id,
        )
        db.add(plan)
        await db.flush()

        # Add days & exercises
        for day_data in data.days:
            plan_day = WorkoutPlanDay(
                plan_id=plan.id,
                day_name=day_data.day_name,
                day_number=day_data.day_number,
            )
            db.add(plan_day)
            await db.flush()

            for idx, ex_data in enumerate(day_data.exercises, start=1):
                plan_exercise = WorkoutPlanExercise(
                    plan_day_id=plan_day.id,
                    exercise_id=ex_data.exercise_id,
                    order_index=ex_data.order_index or idx,
                    sets=ex_data.sets,
                    target_reps=ex_data.target_reps,
                    target_duration_seconds=ex_data.target_duration_seconds,
                    target_weight_kg=ex_data.target_weight_kg,
                    rest_period_seconds=ex_data.rest_period_seconds,
                    trainer_notes=ex_data.trainer_notes,
                )
                db.add(plan_exercise)

        await db.commit()
        return await cls.get_workout_plan_by_id(db, plan.id)

    @staticmethod
    async def get_workout_plan_by_id(db: AsyncSession, plan_id: UUID) -> WorkoutPlanOut:
        stmt = (
            select(WorkoutPlan)
            .options(
                selectinload(WorkoutPlan.member),
                selectinload(WorkoutPlan.trainer).selectinload(Trainer.user),
                selectinload(WorkoutPlan.days)
                .selectinload(WorkoutPlanDay.exercises)
                .selectinload(WorkoutPlanExercise.exercise),
            )
            .where(WorkoutPlan.id == plan_id)
        )
        res = await db.execute(stmt)
        plan = res.scalar_one_or_none()
        if not plan:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workout plan not found.")

        trainer_name = plan.trainer.user.full_name if plan.trainer and plan.trainer.user else None
        member_name = plan.member.full_name if plan.member else None

        days_out: List[WorkoutPlanDayOut] = []
        for d in sorted(plan.days, key=lambda x: x.day_number):
            ex_outs: List[WorkoutPlanExerciseOut] = []
            for e in sorted(d.exercises, key=lambda x: x.order_index):
                ex_outs.append(
                    WorkoutPlanExerciseOut(
                        id=e.id,
                        plan_day_id=e.plan_day_id,
                        exercise_id=e.exercise_id,
                        order_index=e.order_index,
                        sets=e.sets,
                        target_reps=e.target_reps,
                        target_duration_seconds=e.target_duration_seconds,
                        target_weight_kg=e.target_weight_kg,
                        rest_period_seconds=e.rest_period_seconds,
                        trainer_notes=e.trainer_notes,
                        exercise=ExerciseOut.model_validate(e.exercise) if e.exercise else None,
                    )
                )
            days_out.append(
                WorkoutPlanDayOut(
                    id=d.id,
                    plan_id=d.plan_id,
                    day_name=d.day_name,
                    day_number=d.day_number,
                    exercises=ex_outs,
                )
            )

        return WorkoutPlanOut(
            id=plan.id,
            name=plan.name,
            member_id=plan.member_id,
            trainer_id=plan.trainer_id,
            goal=plan.goal,
            start_date=plan.start_date,
            end_date=plan.end_date,
            days_per_week=plan.days_per_week,
            status=plan.status,
            notes=plan.notes,
            created_at=plan.created_at,
            member_name=member_name,
            trainer_name=trainer_name,
            days=days_out,
        )

    @classmethod
    async def list_workout_plans(
        cls,
        db: AsyncSession,
        member_id: Optional[UUID] = None,
        trainer_id: Optional[UUID] = None,
        status: Optional[str] = "active",
    ) -> List[WorkoutPlanOut]:
        stmt = (
            select(WorkoutPlan)
            .options(
                selectinload(WorkoutPlan.member),
                selectinload(WorkoutPlan.trainer).selectinload(Trainer.user),
                selectinload(WorkoutPlan.days)
                .selectinload(WorkoutPlanDay.exercises)
                .selectinload(WorkoutPlanExercise.exercise),
            )
            .order_by(desc(WorkoutPlan.created_at))
        )
        if member_id:
            stmt = stmt.where(WorkoutPlan.member_id == member_id)
        if trainer_id:
            stmt = stmt.where(WorkoutPlan.trainer_id == trainer_id)
        if status and status != "all":
            stmt = stmt.where(WorkoutPlan.status == status)

        res = await db.execute(stmt)
        plans = res.scalars().all()
        return [await cls.get_workout_plan_by_id(db, p.id) for p in plans]

    # ─── 3. Member Workout Session Logging ───

    @staticmethod
    async def log_workout(
        db: AsyncSession,
        data: WorkoutLogCreate,
    ) -> WorkoutLogOut:
        """Record completed workout set data for an exercise."""
        exercise = await WorkoutService.get_exercise_by_id(db, data.exercise_id)

        log = WorkoutLog(
            member_id=data.member_id,
            plan_id=data.plan_id,
            exercise_id=data.exercise_id,
            log_date=data.log_date or date.today(),
            notes=data.notes,
        )
        db.add(log)
        await db.flush()

        for s in data.sets:
            log_set = WorkoutLogSet(
                log_id=log.id,
                set_number=s.set_number,
                reps=s.reps,
                weight_kg=s.weight_kg,
                duration_seconds=s.duration_seconds,
                distance_meters=s.distance_meters,
                incline=s.incline,
                resistance=s.resistance,
            )
            db.add(log_set)

        await db.commit()
        await db.refresh(log)

        stmt = (
            select(WorkoutLog)
            .options(selectinload(WorkoutLog.exercise), selectinload(WorkoutLog.sets))
            .where(WorkoutLog.id == log.id)
        )
        reloaded = (await db.execute(stmt)).scalar_one()

        return WorkoutLogOut(
            id=reloaded.id,
            member_id=reloaded.member_id,
            plan_id=reloaded.plan_id,
            exercise_id=reloaded.exercise_id,
            log_date=reloaded.log_date,
            notes=reloaded.notes,
            created_at=reloaded.created_at,
            exercise_name=reloaded.exercise.name,
            equipment_name=reloaded.exercise.equipment_name,
            category=reloaded.exercise.category,
            sets=[
                WorkoutLogSetOut(
                    id=st.id,
                    set_number=st.set_number,
                    reps=st.reps,
                    weight_kg=st.weight_kg,
                    duration_seconds=st.duration_seconds,
                    distance_meters=st.distance_meters,
                    incline=st.incline,
                    resistance=st.resistance,
                )
                for st in sorted(reloaded.sets, key=lambda x: x.set_number)
            ],
        )

    @staticmethod
    async def list_member_logs(
        db: AsyncSession,
        member_id: UUID,
        limit: int = 50,
    ) -> List[WorkoutLogOut]:
        stmt = (
            select(WorkoutLog)
            .options(selectinload(WorkoutLog.exercise), selectinload(WorkoutLog.sets))
            .where(WorkoutLog.member_id == member_id)
            .order_by(desc(WorkoutLog.log_date), desc(WorkoutLog.created_at))
            .limit(limit)
        )
        res = await db.execute(stmt)
        logs = res.scalars().all()

        results = []
        for l in logs:
            results.append(
                WorkoutLogOut(
                    id=l.id,
                    member_id=l.member_id,
                    plan_id=l.plan_id,
                    exercise_id=l.exercise_id,
                    log_date=l.log_date,
                    notes=l.notes,
                    created_at=l.created_at,
                    exercise_name=l.exercise.name if l.exercise else "Exercise",
                    equipment_name=l.exercise.equipment_name if l.exercise else None,
                    category=l.exercise.category if l.exercise else None,
                    sets=[
                        WorkoutLogSetOut(
                            id=st.id,
                            set_number=st.set_number,
                            reps=st.reps,
                            weight_kg=st.weight_kg,
                            duration_seconds=st.duration_seconds,
                            distance_meters=st.distance_meters,
                            incline=st.incline,
                            resistance=st.resistance,
                        )
                        for st in sorted(l.sets, key=lambda x: x.set_number)
                    ],
                )
            )
        return results

    # ─── 4. Progress Analytics Engine ───

    @classmethod
    async def get_member_progress(
        cls,
        db: AsyncSession,
        member_id: UUID,
        exercise_id: Optional[UUID] = None,
    ) -> MemberWorkoutProgressOut:
        """Calculate member personal records, weight volume progression, and cardio trends."""
        logs = await cls.list_member_logs(db, member_id, limit=100)

        # 1. Total sessions count
        total_sessions = len(logs)

        # 2. Personal Records (PRs) per exercise
        pr_map: Dict[UUID, PersonalRecord] = {}
        for l in logs:
            if not l.exercise_name:
                continue

            current_pr = pr_map.get(l.exercise_id)
            for s in l.sets:
                if s.weight_kg and (not current_pr or not current_pr.max_weight_kg or s.weight_kg > current_pr.max_weight_kg):
                    pr_map[l.exercise_id] = PersonalRecord(
                        exercise_id=l.exercise_id,
                        exercise_name=l.exercise_name,
                        category=l.category or "strength",
                        max_weight_kg=s.weight_kg,
                        max_reps=s.reps,
                        achieved_date=l.log_date,
                    )

        # 3. Progression Trends
        weight_points: List[WeightProgressionPoint] = []
        cardio_points: List[CardioProgressionPoint] = []

        # Chronological order for charts
        chrono_logs = sorted(logs, key=lambda x: x.log_date)

        for l in chrono_logs:
            # If specific exercise requested or strength
            if (not exercise_id or l.exercise_id == exercise_id) and l.category != "cardio":
                max_w = max([s.weight_kg for s in l.sets if s.weight_kg is not None], default=None)
                if max_w is not None:
                    max_rep = next((s.reps for s in l.sets if s.weight_kg == max_w), None)
                    weight_points.append(
                        WeightProgressionPoint(
                            date=l.log_date,
                            max_weight_kg=max_w,
                            reps=max_rep,
                        )
                    )

            # Cardio trend
            if l.category == "cardio":
                total_duration = sum([s.duration_seconds for s in l.sets if s.duration_seconds is not None], 0)
                total_distance = sum([s.distance_meters for s in l.sets if s.distance_meters is not None], 0)
                cardio_points.append(
                    CardioProgressionPoint(
                        date=l.log_date,
                        duration_minutes=round(total_duration / 60.0, 1),
                        distance_km=round(total_distance / 1000.0, 2) if total_distance > 0 else None,
                    )
                )

        return MemberWorkoutProgressOut(
            member_id=member_id,
            total_sessions_logged=total_sessions,
            personal_records=list(pr_map.values()),
            recent_logs=logs[:10],
            exercise_weight_trends=weight_points,
            cardio_trends=cardio_points,
        )
