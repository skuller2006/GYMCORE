import asyncio
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

from app.core.database import Base, get_db
from app.main import app
from app.models.user import Role, User, UserRole
from app.core.security import hash_password

import os
from urllib.parse import urlparse, urlunparse

# Use dedicated Postgres test database
base_url = os.getenv("DATABASE_URL", "postgresql+asyncpg://gymcore:gymcore_dev_password@postgres:5432/gymcore")
parsed = urlparse(base_url)
test_db_url = urlunparse(parsed._replace(path="/gymcore_test"))

TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL", test_db_url)

test_engine = create_async_engine(TEST_DATABASE_URL, echo=False)
TestSessionLocal = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)


@pytest_asyncio.fixture(scope="session")
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(scope="function")
async def db_session():
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with TestSessionLocal() as session:
        # Seed test roles
        for role_name in ["admin", "receptionist", "trainer", "member"]:
            role = Role(name=role_name, description=f"Test {role_name}")
            session.add(role)
        await session.commit()

        yield session

    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture(scope="function")
async def client(db_session):
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()
