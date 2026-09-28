import asyncio
from datetime import date, datetime, timezone
from sqlalchemy import select, and_, or_
from sqlalchemy.orm import joinedload

from app.tasks.celery_app import celery_app
from app.core.database import AsyncSessionLocal
from app.models.membership import Subscription
from app.models.member import Member
from app.models.user import User, UserRole, Role
from app.models.notification import Notification, NotificationDeliveryLog


async def _async_process_expiry_reminders():
    today = date.today()
    now = datetime.now(timezone.utc)
    reminders_sent = 0

    async with AsyncSessionLocal() as db:
        # Find all active or expiring_soon subscriptions
        stmt = (
            select(Subscription)
            .options(joinedload(Subscription.member), joinedload(Subscription.plan))
            .where(
                Subscription.status.in_(["active", "expiring_soon"]),
            )
        )
        subscriptions = (await db.execute(stmt)).scalars().all()

        # Get all admin and staff user IDs to receive system alerts
        staff_stmt = (
            select(User.id)
            .join(UserRole, User.id == UserRole.user_id)
            .join(Role, UserRole.role_id == Role.id)
            .where(Role.name.in_(["admin", "receptionist"]))
        )
        staff_user_ids = (await db.execute(staff_stmt)).scalars().all()

        for sub in subscriptions:
            days_left = (sub.end_date - today).days

            # Auto-update status if needed
            if days_left < 0 and sub.status != "expired":
                sub.status = "expired"
                db.add(sub)
            elif 0 <= days_left <= 7 and sub.status == "active":
                sub.status = "expiring_soon"
                db.add(sub)

            # Check if this threshold matches standard reminder days [7, 3, 1, 0]
            if days_left in [7, 3, 1, 0]:
                member_name = sub.member.full_name if sub.member else "Member"
                member_code = sub.member.member_code if sub.member else ""
                plan_name = sub.plan.name if sub.plan else "Membership Plan"

                if days_left == 0:
                    title = f"Membership Expires Today: {member_name}"
                    message = f"{member_name} ({member_code}) subscription to '{plan_name}' expires today ({sub.end_date.strftime('%d %b %Y')}). Please initiate renewal."
                else:
                    title = f"Membership Expiry Warning: {days_left} Days Left"
                    message = f"{member_name} ({member_code}) subscription to '{plan_name}' will expire in {days_left} days on {sub.end_date.strftime('%d %b %Y')}."

                # Target users: Member (if has linked user) + Gym staff
                target_users = set(staff_user_ids)
                if sub.member and sub.member.user_id:
                    target_users.add(sub.member.user_id)

                for u_id in target_users:
                    # Prevent duplicate alert on the exact same day
                    dup_stmt = select(Notification).where(
                        Notification.user_id == u_id,
                        Notification.type == "membership_expiry",
                        Notification.title == title,
                    )
                    existing = (await db.execute(dup_stmt)).first()
                    if not existing:
                        notif = Notification(
                            user_id=u_id,
                            title=title,
                            message=message,
                            type="membership_expiry",
                            link=f"/members",
                            is_read=False,
                        )
                        db.add(notif)
                        await db.flush()

                        # Add in-app delivery log
                        log = NotificationDeliveryLog(
                            notification_id=notif.id,
                            user_id=u_id,
                            channel="in_app",
                            status="delivered",
                            sent_at=now,
                        )
                        db.add(log)
                        reminders_sent += 1

        await db.commit()
    return reminders_sent


@celery_app.task(name="app.tasks.notifications.process_expiry_reminders")
def process_expiry_reminders():
    """Celery periodic task scanning for subscriptions expiring in 7, 3, 1, or 0 days."""
    return asyncio.run(_async_process_expiry_reminders())
