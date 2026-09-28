from pydantic import BaseModel, Field
from typing import Optional, List
from uuid import UUID
from datetime import datetime


class NotificationBase(BaseModel):
    title: str = Field(..., max_length=255)
    message: str = Field(..., min_length=1)
    type: str = Field(..., pattern="^(membership_expiry|payment|workout|system)$")
    link: Optional[str] = Field(None, max_length=500)


class NotificationCreate(NotificationBase):
    user_id: UUID


class NotificationOut(NotificationBase):
    id: UUID
    user_id: UUID
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class NotificationListOut(BaseModel):
    items: List[NotificationOut]
    unread_count: int
    total_count: int


class NotificationPreferenceOut(BaseModel):
    user_id: UUID
    email_enabled: bool
    sms_enabled: bool
    in_app_enabled: bool
    expiry_reminder_days: List[int]

    model_config = {"from_attributes": True}


class NotificationPreferenceUpdate(BaseModel):
    email_enabled: Optional[bool] = None
    sms_enabled: Optional[bool] = None
    in_app_enabled: Optional[bool] = None
    expiry_reminder_days: Optional[List[int]] = None


class NotificationDeliveryLogOut(BaseModel):
    id: UUID
    notification_id: Optional[UUID] = None
    user_id: UUID
    channel: str
    status: str
    error_message: Optional[str] = None
    sent_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}
