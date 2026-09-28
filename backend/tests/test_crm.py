import pytest
from sqlalchemy import select
from app.models.user import Role, User, UserRole
from app.core.security import hash_password


@pytest.mark.asyncio
async def test_member_and_subscription_flow(client, db_session):
    # 1. Setup admin user
    role_res = await db_session.execute(select(Role).where(Role.name == "admin"))
    admin_role = role_res.scalar_one()

    admin = User(
        email="crmadmin@gymcore.local",
        hashed_password=hash_password("Admin@12345"),
        full_name="CRM Admin",
        is_active=True,
        is_superuser=True,
    )
    db_session.add(admin)
    await db_session.flush()

    db_session.add(UserRole(user_id=admin.id, role_id=admin_role.id))
    await db_session.commit()

    # Login to get token
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "crmadmin@gymcore.local", "password": "Admin@12345"},
    )
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Create Membership Plan
    plan_res = await client.post(
        "/api/v1/plans",
        headers=headers,
        json={
            "name": "Quarterly Machine Fit",
            "duration_days": 90,
            "base_price_paise": 500000, # ₹5,000
            "joining_fee_paise": 50000, # ₹500
            "benefits": ["Cardio access", "Strength machines"],
        },
    )
    assert plan_res.status_code == 200
    plan = plan_res.json()
    assert plan["name"] == "Quarterly Machine Fit"
    assert plan["base_price_paise"] == 500000

    # 3. Register Member
    member_res = await client.post(
        "/api/v1/members",
        headers=headers,
        json={
            "full_name": "Ramesh Kumar",
            "email": "ramesh@example.com",
            "phone": "+919876543299",
            "gender": "male",
            "fitness_goals": "Weight loss on treadmill and elliptical",
        },
    )
    assert member_res.status_code == 200
    member = member_res.json()
    assert member["full_name"] == "Ramesh Kumar"
    assert member["member_code"].startswith("GC-")

    # 4. Duplicate Member Check (Same email should fail with 409)
    dup_res = await client.post(
        "/api/v1/members",
        headers=headers,
        json={
            "full_name": "Ramesh Kumar Duplicate",
            "email": "ramesh@example.com",
            "phone": "+919876543288",
        },
    )
    assert dup_res.status_code == 409

    # 5. Purchase Subscription
    sub_res = await client.post(
        "/api/v1/subscriptions",
        headers=headers,
        json={
            "member_id": member["id"],
            "plan_id": plan["id"],
            "discount_amount_paise": 50000, # ₹500 discount
        },
    )
    assert sub_res.status_code == 200
    sub = sub_res.json()
    # base 500000 + joining 50000 = 550000, minus 50000 discount = 500000
    assert sub["final_price_paise"] == 500000
    assert sub["outstanding_balance_paise"] == 500000
    assert sub["amount_paid_paise"] == 0

    # 6. Record Partial Payment
    pay_res = await client.post(
        "/api/v1/payments",
        headers=headers,
        json={
            "member_id": member["id"],
            "subscription_id": sub["id"],
            "amount_paise": 300000, # ₹3,000 paid
            "payment_method": "upi",
            "notes": "Initial installment",
        },
    )
    assert pay_res.status_code == 200
    payment = pay_res.json()
    assert payment["amount_paise"] == 300000
    assert payment["status"] == "completed"

    # 7. Verify Subscription updated balance
    updated_sub_res = await client.get(
        f"/api/v1/subscriptions/{sub['id']}",
        headers=headers,
    )
    assert updated_sub_res.status_code == 200
    updated_sub = updated_sub_res.json()
    assert updated_sub["amount_paid_paise"] == 300000
    assert updated_sub["outstanding_balance_paise"] == 200000
