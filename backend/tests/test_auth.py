import pytest
from sqlalchemy import select
from app.models.user import User, Role, UserRole
from app.core.security import hash_password


@pytest.mark.asyncio
async def test_health_check(client):
    response = await client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


@pytest.mark.asyncio
async def test_login_and_get_me(client, db_session):
    # Setup test admin
    role_res = await db_session.execute(select(Role).where(Role.name == "admin"))
    admin_role = role_res.scalar_one()

    user = User(
        email="testadmin@gymcore.local",
        hashed_password=hash_password("Admin@12345"),
        full_name="Test Admin",
        is_active=True,
        is_superuser=True,
    )
    db_session.add(user)
    await db_session.flush()

    user_role = UserRole(user_id=user.id, role_id=admin_role.id)
    db_session.add(user_role)
    await db_session.commit()

    # Attempt login
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "testadmin@gymcore.local", "password": "Admin@12345"},
    )
    assert login_res.status_code == 200
    tokens = login_res.json()
    assert "access_token" in tokens
    assert "refresh_token" in tokens

    # Access /auth/me
    me_res = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert me_res.status_code == 200
    user_data = me_res.json()
    assert user_data["email"] == "testadmin@gymcore.local"
    assert "admin" in user_data["roles"]


@pytest.mark.asyncio
async def test_invalid_login(client):
    res = await client.post(
        "/api/v1/auth/login",
        json={"email": "nonexistent@gymcore.local", "password": "wrongpassword"},
    )
    assert res.status_code == 401
