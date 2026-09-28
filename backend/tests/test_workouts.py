import pytest
from datetime import date
from sqlalchemy import select
from app.models.user import Role, User, UserRole
from app.models.member import Member
from app.core.security import hash_password


@pytest.mark.asyncio
async def test_workout_management_flow(client, db_session):
    # 1. Setup trainer user & admin
    role_res = await db_session.execute(select(Role).where(Role.name == "admin"))
    admin_role = role_res.scalar_one()

    admin = User(
        email="traineradmin@gymcore.local",
        hashed_password=hash_password("Admin@12345"),
        full_name="Trainer Admin",
        is_active=True,
        is_superuser=True,
    )
    db_session.add(admin)
    await db_session.flush()
    db_session.add(UserRole(user_id=admin.id, role_id=admin_role.id))

    # Setup member
    member = Member(
        member_code="GC-5001",
        full_name="Vijay Sharma",
        email="vijay@example.com",
        phone="+919876543211",
        registration_date=date(2026, 9, 1),
        status="active",
        is_archived=False,
    )
    db_session.add(member)
    await db_session.commit()

    # Login
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "traineradmin@gymcore.local", "password": "Admin@12345"},
    )
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Create Exercise
    ex_res = await client.post(
        "/api/v1/workouts/exercises",
        headers=headers,
        json={
            "name": "Seated Chest Press",
            "category": "chest",
            "target_muscle_group": "Pectoralis Major",
            "equipment_name": "Chest Press Machine",
            "difficulty_level": "beginner",
            "instructions": "Keep back flat on pad, press handles forward.",
        },
    )
    assert ex_res.status_code == 200
    chest_press = ex_res.json()
    assert chest_press["name"] == "Seated Chest Press"

    # Cardio exercise
    cardio_res = await client.post(
        "/api/v1/workouts/exercises",
        headers=headers,
        json={
            "name": "Commercial Treadmill Walk",
            "category": "cardio",
            "target_muscle_group": "Cardiovascular endurance",
            "equipment_name": "Treadmill Machine",
            "difficulty_level": "beginner",
        },
    )
    assert cardio_res.status_code == 200
    treadmill = cardio_res.json()

    # 3. Create Multi-Day Workout Plan
    plan_res = await client.post(
        "/api/v1/workouts/plans",
        headers=headers,
        json={
            "name": "Upper & Cardio Machine Conditioning",
            "member_id": str(member.id),
            "days_per_week": 2,
            "goal": "Build chest and cardio endurance",
            "days": [
                {
                    "day_name": "Day 1 - Chest Focus",
                    "day_number": 1,
                    "exercises": [
                        {
                            "exercise_id": chest_press["id"],
                            "order_index": 1,
                            "sets": 3,
                            "target_reps": 10,
                            "target_weight_kg": 40.0,
                            "rest_period_seconds": 60,
                        }
                    ],
                },
                {
                    "day_name": "Day 2 - Cardio Conditioning",
                    "day_number": 2,
                    "exercises": [
                        {
                            "exercise_id": treadmill["id"],
                            "order_index": 1,
                            "sets": 1,
                            "target_duration_seconds": 1200,
                        }
                    ],
                },
            ],
        },
    )
    assert plan_res.status_code == 200
    plan = plan_res.json()
    assert plan["name"] == "Upper & Cardio Machine Conditioning"
    assert len(plan["days"]) == 2

    # 4. Member Logs Completed Workout Session
    log_res = await client.post(
        "/api/v1/workouts/logs",
        headers=headers,
        json={
            "member_id": str(member.id),
            "plan_id": plan["id"],
            "exercise_id": chest_press["id"],
            "notes": "Felt good, increased weight on 3rd set",
            "sets": [
                {"set_number": 1, "reps": 10, "weight_kg": 40.0},
                {"set_number": 2, "reps": 10, "weight_kg": 42.5},
                {"set_number": 3, "reps": 8, "weight_kg": 45.0},
            ],
        },
    )
    assert log_res.status_code == 200
    log = log_res.json()
    assert len(log["sets"]) == 3
    assert log["exercise_name"] == "Seated Chest Press"

    # 5. Query Progress Analytics
    prog_res = await client.get(
        f"/api/v1/workouts/progress/{member.id}",
        headers=headers,
    )
    assert prog_res.status_code == 200
    progress = prog_res.json()
    assert progress["total_sessions_logged"] == 1
    assert len(progress["personal_records"]) == 1
    assert float(progress["personal_records"][0]["max_weight_kg"]) == 45.0
