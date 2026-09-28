from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_user, CurrentUser, RequireAdmin
from app.schemas.auth import (
    LoginRequest,
    TokenResponse,
    RefreshTokenRequest,
    PasswordChangeRequest,
    UserCreate,
    UserOut,
    ProfileUpdate,
)
from app.services.auth import authenticate_user, refresh_access_token, create_user
from app.core.security import verify_password, hash_password
from app.models.user import User

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=TokenResponse)
async def login(
    data: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    """Authenticate user with email and password, returning JWT access and refresh tokens."""
    return await authenticate_user(db, data)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    data: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
):
    """Get a fresh access token using a valid refresh token."""
    return await refresh_access_token(db, data.refresh_token)


@router.get("/me", response_model=UserOut)
async def get_me(
    current_user: CurrentUser,
):
    """Return the profile and roles of the authenticated user."""
    return UserOut.from_user(current_user)


@router.patch("/me", response_model=UserOut)
async def update_me(
    data: ProfileUpdate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Update profile details for the currently authenticated user."""
    if data.full_name is not None:
        current_user.full_name = data.full_name
    if data.phone is not None:
        current_user.phone = data.phone
    db.add(current_user)
    await db.commit()
    await db.refresh(current_user)
    return UserOut.from_user(current_user)


@router.post("/change-password")
async def change_password(
    data: PasswordChangeRequest,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Change the current user's password after verifying existing password."""
    if not verify_password(data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password does not match",
        )
    current_user.hashed_password = hash_password(data.new_password)
    db.add(current_user)
    await db.commit()
    return {"message": "Password changed successfully"}


@router.post("/users", response_model=UserOut, dependencies=[RequireAdmin])
async def create_user_endpoint(
    data: UserCreate,
    db: AsyncSession = Depends(get_db),
):
    """Admin-only endpoint to create staff, trainers, or administrative accounts."""
    user = await create_user(db, data)
    return UserOut.from_user(user)
