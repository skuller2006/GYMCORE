from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from uuid import UUID

from app.core.database import get_db
from app.core.dependencies import CurrentUser
from app.schemas.notification import (
    NotificationListOut,
    NotificationOut,
    NotificationPreferenceOut,
    NotificationPreferenceUpdate,
)
from app.services.notification import NotificationService

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=NotificationListOut)
async def list_notifications(
    unread_only: bool = Query(False, description="Filter for unread alerts only"),
    notification_type: Optional[str] = Query(None, description="Filter by type (expiry, payment, workout, system)"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve in-app notifications and unread counter for current authenticated user."""
    return await NotificationService.list_user_notifications(
        db=db,
        user_id=current_user.id,
        unread_only=unread_only,
        notification_type=notification_type,
        skip=skip,
        limit=limit,
    )


@router.post("/{notification_id}/read", response_model=NotificationOut)
async def mark_notification_as_read(
    notification_id: UUID,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Mark a specific notification as read."""
    notification = await NotificationService.mark_as_read(
        db=db,
        notification_id=notification_id,
        user_id=current_user.id,
    )
    return NotificationOut.model_validate(notification)


@router.post("/read-all")
async def mark_all_as_read(
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Mark all active notifications for the current user as read."""
    count = await NotificationService.mark_all_as_read(db=db, user_id=current_user.id)
    return {"message": f"Marked {count} notifications as read", "updated_count": count}


@router.get("/preferences", response_model=NotificationPreferenceOut)
async def get_notification_preferences(
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve the user's notification delivery and expiry reminder preferences."""
    return await NotificationService.get_or_create_preference(db=db, user_id=current_user.id)


@router.patch("/preferences", response_model=NotificationPreferenceOut)
async def update_notification_preferences(
    data: NotificationPreferenceUpdate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Update notification channel preferences and reminder day thresholds."""
    return await NotificationService.update_preference(
        db=db,
        user_id=current_user.id,
        data=data,
    )
