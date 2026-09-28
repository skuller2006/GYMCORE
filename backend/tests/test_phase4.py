import pytest
from datetime import date, timedelta
from app.models.user import User, UserRole, Role
from app.models.expense import ExpenseCategory, Expense
from app.models.membership import MembershipPlan, Subscription
from app.models.member import Member
from app.models.payment import Payment
from app.core.security import hash_password, create_access_token
from sqlalchemy import select


@pytest.mark.asyncio
async def test_expense_crud_and_summary(client, db_session):
    # 1. Create an admin user
    admin = User(
        email="admin@test.local",
        hashed_password=hash_password("Pass1234!"),
        full_name="Admin Test",
        is_active=True,
    )
    db_session.add(admin)
    await db_session.flush()

    admin_role = (await db_session.execute(select(Role).where(Role.name == "admin"))).scalar_one()
    db_session.add(UserRole(user_id=admin.id, role_id=admin_role.id))

    # Add expense category
    category = ExpenseCategory(name="Premises Rent", description="Monthly gym lease", is_active=True)
    db_session.add(category)
    await db_session.commit()

    token = create_access_token(data={"sub": str(admin.id), "email": admin.email, "roles": ["admin"]})
    headers = {"Authorization": f"Bearer {token}"}

    # 2. List categories
    res = await client.get("/api/v1/expenses/categories", headers=headers)
    assert res.status_code == 200
    categories = res.json()
    assert len(categories) == 1
    assert categories[0]["name"] == "Premises Rent"

    # 3. Create Expense
    exp_payload = {
        "category_id": str(category.id),
        "description": "October Rent Payment",
        "amount_paise": 15000000,
        "expense_date": str(date.today()),
        "payment_method": "bank_transfer",
        "vendor": "Prime Properties Ltd",
    }
    create_res = await client.post("/api/v1/expenses", json=exp_payload, headers=headers)
    assert create_res.status_code == 201
    expense_data = create_res.json()
    assert expense_data["description"] == "October Rent Payment"
    assert expense_data["amount_paise"] == 15000000
    expense_id = expense_data["id"]

    # 4. Summary
    sum_res = await client.get("/api/v1/expenses/summary", headers=headers)
    assert sum_res.status_code == 200
    summary = sum_res.json()
    assert summary["total_amount_paise"] == 15000000
    assert summary["total_count"] == 1
    assert len(summary["by_category"]) == 1

    # 5. Soft-archive
    del_res = await client.delete(f"/api/v1/expenses/{expense_id}", headers=headers)
    assert del_res.status_code == 200
    assert del_res.json()["is_archived"] is True


@pytest.mark.asyncio
async def test_analytics_dashboard(client, db_session):
    admin = User(
        email="admin2@test.local",
        hashed_password=hash_password("Pass1234!"),
        full_name="Admin Analytics Test",
        is_active=True,
    )
    db_session.add(admin)
    await db_session.flush()

    admin_role = (await db_session.execute(select(Role).where(Role.name == "admin"))).scalar_one()
    db_session.add(UserRole(user_id=admin.id, role_id=admin_role.id))

    # Add Member
    member = Member(
        member_code="GC-9999",
        full_name="Test Athlete",
        email="athlete@test.local",
        phone="+919876543210",
        registration_date=date.today(),
        status="active",
    )
    db_session.add(member)

    # Add Plan & Active Subscription
    plan = MembershipPlan(
        name="Quarterly Fit",
        duration_days=90,
        base_price_paise=600000,
        joining_fee_paise=0,
        is_active=True,
    )
    db_session.add(plan)
    await db_session.flush()

    sub = Subscription(
        member_id=member.id,
        plan_id=plan.id,
        start_date=date.today(),
        end_date=date.today() + timedelta(days=90),
        original_price_paise=600000,
        final_price_paise=600000,
        amount_paid_paise=600000,
        outstanding_balance_paise=0,
        status="active",
    )
    db_session.add(sub)

    # Add completed payment
    pay = Payment(
        member_id=member.id,
        subscription_id=sub.id,
        amount_paise=600000,
        currency="INR",
        payment_method="upi",
        payment_date=date.today(),
        status="completed",
    )
    db_session.add(pay)
    await db_session.commit()

    token = create_access_token(data={"sub": str(admin.id), "email": admin.email, "roles": ["admin"]})
    headers = {"Authorization": f"Bearer {token}"}

    res = await client.get("/api/v1/analytics/dashboard", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["kpis"]["total_members"] == 1
    assert data["kpis"]["active_memberships"] == 1
    assert data["kpis"]["revenue_collected_paise"] == 600000
    assert len(data["revenue_trends"]) == 6
    assert len(data["plan_distribution"]) == 1
    assert data["plan_distribution"][0]["member_count"] == 1


@pytest.mark.asyncio
async def test_notifications_flow(client, db_session):
    admin = User(
        email="admin3@test.local",
        hashed_password=hash_password("Pass1234!"),
        full_name="Admin Notification Test",
        is_active=True,
    )
    db_session.add(admin)
    await db_session.flush()

    admin_role = (await db_session.execute(select(Role).where(Role.name == "admin"))).scalar_one()
    db_session.add(UserRole(user_id=admin.id, role_id=admin_role.id))
    await db_session.commit()

    token = create_access_token(data={"sub": str(admin.id), "email": admin.email, "roles": ["admin"]})
    headers = {"Authorization": f"Bearer {token}"}

    # Preferences
    pref_res = await client.get("/api/v1/notifications/preferences", headers=headers)
    assert pref_res.status_code == 200
    assert pref_res.json()["email_enabled"] is True

    # Update preferences
    patch_res = await client.patch(
        "/api/v1/notifications/preferences",
        json={"email_enabled": False, "sms_enabled": True},
        headers=headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["email_enabled"] is False
    assert patch_res.json()["sms_enabled"] is True

    # Empty notifications list
    notif_res = await client.get("/api/v1/notifications", headers=headers)
    assert notif_res.status_code == 200
    assert notif_res.json()["unread_count"] == 0
