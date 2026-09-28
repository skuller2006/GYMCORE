import pytest
from datetime import date, timedelta
from app.models.user import User, UserRole, Role
from app.models.member import Member
from app.models.membership import MembershipPlan, Subscription
from app.models.payment import Payment
from app.models.expense import ExpenseCategory, Expense
from app.core.security import hash_password, create_access_token
from sqlalchemy import select


@pytest.mark.asyncio
async def test_member_self_service(client, db_session):
    # 1. Create member user
    mem_user = User(
        email="selfmember@test.local",
        hashed_password=hash_password("Pass1234!"),
        full_name="Self Member Test",
        is_active=True,
    )
    db_session.add(mem_user)
    await db_session.flush()

    mem_role = (await db_session.execute(select(Role).where(Role.name == "member"))).scalar_one()
    db_session.add(UserRole(user_id=mem_user.id, role_id=mem_role.id))

    # Create linked member record
    member = Member(
        user_id=mem_user.id,
        member_code="GC-8888",
        full_name="Self Member Test",
        email="selfmember@test.local",
        phone="+919876543299",
        registration_date=date.today(),
        emergency_contact_name="Family Contact",
        emergency_contact_phone="+919876543298",
        status="active",
        is_archived=False,
    )
    db_session.add(member)
    await db_session.commit()

    token = create_access_token(data={"sub": str(mem_user.id), "email": mem_user.email, "roles": ["member"]})
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Get my profile
    res = await client.get("/api/v1/members/me", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["member_code"] == "GC-8888"
    assert data["full_name"] == "Self Member Test"

    # 3. Update my profile
    patch_res = await client.patch(
        "/api/v1/members/me",
        json={"address": "New Apartment Flat 101", "fitness_goals": "Lose 5kg fat"},
        headers=headers,
    )
    assert patch_res.status_code == 200
    updated_data = patch_res.json()
    assert updated_data["address"] == "New Apartment Flat 101"
    assert updated_data["fitness_goals"] == "Lose 5kg fat"


@pytest.mark.asyncio
async def test_settings_flow(client, db_session):
    # Admin user
    admin = User(
        email="settingsadmin@test.local",
        hashed_password=hash_password("Pass1234!"),
        full_name="Settings Admin",
        is_active=True,
    )
    db_session.add(admin)
    await db_session.flush()

    admin_role = (await db_session.execute(select(Role).where(Role.name == "admin"))).scalar_one()
    db_session.add(UserRole(user_id=admin.id, role_id=admin_role.id))
    await db_session.commit()

    token = create_access_token(data={"sub": str(admin.id), "email": admin.email, "roles": ["admin"]})
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Get default settings
    res = await client.get("/api/v1/settings", headers=headers)
    assert res.status_code == 200
    settings_data = res.json()
    assert "gym_profile" in settings_data
    assert settings_data["gym_profile"]["name"] == "GYMCORE Fitness Center"

    # 2. Update gym profile
    patch_res = await client.patch(
        "/api/v1/settings",
        json={
            "gym_profile": {"name": "GYMCORE Elite Club", "tax_rate_percent": 18},
            "membership_rules": {"max_freeze_days_per_year": 45},
        },
        headers=headers,
    )
    assert patch_res.status_code == 200
    updated_settings = patch_res.json()
    assert updated_settings["gym_profile"]["name"] == "GYMCORE Elite Club"
    assert updated_settings["membership_rules"]["max_freeze_days_per_year"] == 45


@pytest.mark.asyncio
async def test_reports_csv_exports(client, db_session):
    admin = User(
        email="reportsadmin@test.local",
        hashed_password=hash_password("Pass1234!"),
        full_name="Reports Admin",
        is_active=True,
    )
    db_session.add(admin)
    await db_session.flush()

    admin_role = (await db_session.execute(select(Role).where(Role.name == "admin"))).scalar_one()
    db_session.add(UserRole(user_id=admin.id, role_id=admin_role.id))

    # Add sample records
    member = Member(
        member_code="GC-7777",
        full_name="Report Member",
        email="report@test.local",
        phone="+919876543200",
        registration_date=date.today(),
        status="active",
    )
    db_session.add(member)

    cat = ExpenseCategory(name="Cleaning", description="Housekeeping supplies", is_active=True)
    db_session.add(cat)
    await db_session.flush()

    exp = Expense(
        category_id=cat.id,
        description="Sanitizers",
        amount_paise=50000,
        expense_date=date.today(),
        payment_method="cash",
    )
    db_session.add(exp)
    await db_session.commit()

    token = create_access_token(data={"sub": str(admin.id), "email": admin.email, "roles": ["admin"]})
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Members CSV export
    m_csv = await client.get("/api/v1/reports/members/csv", headers=headers)
    assert m_csv.status_code == 200
    assert "text/csv" in m_csv.headers["content-type"]
    assert "GC-7777" in m_csv.text

    # 2. Expenses CSV export
    e_csv = await client.get("/api/v1/reports/expenses/csv", headers=headers)
    assert e_csv.status_code == 200
    assert "Sanitizers" in e_csv.text

    # 3. Payments CSV export
    p_csv = await client.get("/api/v1/reports/payments/csv", headers=headers)
    assert p_csv.status_code == 200
    assert "text/csv" in p_csv.headers["content-type"]

    # 4. Subscriptions CSV export
    s_csv = await client.get("/api/v1/reports/subscriptions/csv", headers=headers)
    assert s_csv.status_code == 200
    assert "text/csv" in s_csv.headers["content-type"]
