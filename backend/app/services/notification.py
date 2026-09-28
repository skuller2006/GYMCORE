from typing import Optional, List, Tuple
from uuid import UUID
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, update
from fastapi import HTTPException, status

from app.models.notification import Notification, NotificationPreference, NotificationDeliveryLog
from app.schemas.notification import (
    NotificationCreate,
    NotificationPreferenceUpdate,
    NotificationListOut,
    NotificationOut,
)


class NotificationService:
    @staticmethod
    async def list_user_notifications(
        db: AsyncSession,
        user_id: UUID,
        unread_only: bool = False,
        notification_type: Optional[str] = None,
        skip: int = 0,
        limit: int = 50,
    ) -> NotificationListOut:
        filters = [Notification.user_id == user_id]
        if unread_only:
            filters.append(Notification.is_read == False)
        if notification_type:
            filters.append(Notification.type == notification_type)

        # Total count
        count_stmt = select(func.count(Notification.id)).where(and_(*filters))
        total_count = (await db.execute(count_stmt)).scalar() or 0

        # Unread count
        unread_stmt = select(func.count(Notification.id)).where(
            Notification.user_id == user_id,
            Notification.is_read == False,
        )
        unread_count = (await db.execute(unread_stmt)).scalar() or 0

        # Query items
        stmt = (
            select(Notification)
            .where(and_(*filters))
            .order_by(Notification.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await db.execute(stmt)
        items = list(result.scalars().all())

        return NotificationListOut(
            items=[NotificationOut.model_validate(item) for item in items],
            unread_count=unread_count,
            total_count=total_count,
        )

    @staticmethod
    async def mark_as_read(db: AsyncSession, notification_id: UUID, user_id: UUID) -> Notification:
        stmt = select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
        notification = (await db.execute(stmt)).scalar_one_or_none()
        if not notification:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notification not found",
            )
        notification.is_read = True
        db.add(notification)
        await db.commit()
        await db.refresh(notification)
        return notification

    @staticmethod
    async def mark_all_as_read(db: AsyncSession, user_id: UUID) -> int:
        stmt = (
            update(Notification)
            .where(Notification.user_id == user_id, Notification.is_read == False)
            .values(is_read=True)
        )
        result = await db.execute(stmt)
        await db.commit()
        return result.rowcount

    @staticmethod
    async def create_notification(
        db: AsyncSession,
        data: NotificationCreate,
        channels: Optional[List[str]] = None,
    ) -> Notification:
        now = datetime.now(timezone.utc)
        notification = Notification(
            user_id=data.user_id,
            title=data.title,
            message=data.message,
            type=data.type,
            link=data.link,
            is_read=False,
        )
        db.add(notification)
        await db.flush()

        # Log delivery for requested channels (defaults to in_app)
        target_channels = channels or ["in_app"]
        for ch in target_channels:
            delivery = NotificationDeliveryLog(
                notification_id=notification.id,
                user_id=data.user_id,
                channel=ch,
                status="delivered" if ch == "in_app" else "sent",
                sent_at=now,
            )
            db.add(delivery)

        await db.commit()
        await db.refresh(notification)
        return notification

    @staticmethod
    async def get_or_create_preference(db: AsyncSession, user_id: UUID) -> NotificationPreference:
        stmt = select(NotificationPreference).where(NotificationPreference.user_id == user_id)
        pref = (await db.execute(stmt)).scalar_one_or_none()
        if not pref:
            pref = NotificationPreference(
                user_id=user_id,
                email_enabled=True,
                sms_enabled=False,
                in_app_enabled=True,
                expiry_reminder_days=[7, 3, 1, 0],
            )
            db.add(pref)
            await db.commit()
            await db.refresh(pref)
        return pref

    @staticmethod
    async def update_preference(
        db: AsyncSession,
        user_id: UUID,
        data: NotificationPreferenceUpdate,
    ) -> NotificationPreference:
        pref = await NotificationService.get_or_create_preference(db, user_id)
        if data.email_enabled is not None:
            pref.email_enabled = data.email_enabled
        if data.sms_enabled is not None:
            pref.sms_enabled = data.sms_enabled
        if data.in_app_enabled is not None:
            pref.in_app_enabled = data.in_app_enabled
        if data.expiry_reminder_days is not None:
            pref.expiry_reminder_days = sorted(list(set(data.expiry_reminder_days)), reverse=True)

        db.add(pref)
        await db.commit()
        await db.refresh(pref)
        return pref
