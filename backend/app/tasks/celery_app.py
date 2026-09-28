import os
from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "gymcore_tasks",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone=settings.DEFAULT_TIMEZONE,
    enable_utc=True,
    beat_schedule={
        "check-membership-expiries-daily": {
            "task": "app.tasks.notifications.process_expiry_reminders",
            "schedule": 86400.0,  # Every 24 hours
        },
    },
)
