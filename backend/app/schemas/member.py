from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Any
from uuid import UUID
from datetime import date, datetime


# ─── Member Schemas ───

class MemberBase(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    phone: str = Field(..., min_length=8, max_length=20)
    date_of_birth: Optional[date] = None
    gender: Optional[str] = Field(None, pattern="^(male|female|other|prefer_not_to_say)$")
    profile_photo_url: Optional[str] = None
    address: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    fitness_goals: Optional[str] = None
    medical_notes: Optional[str] = None
    assigned_trainer_id: Optional[UUID] = None


class MemberCreate(MemberBase):
    registration_date: Optional[date] = None


class MemberUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=255)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, min_length=8, max_length=20)
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    profile_photo_url: Optional[str] = None
    address: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    fitness_goals: Optional[str] = None
    medical_notes: Optional[str] = None
    assigned_trainer_id: Optional[UUID] = None
    status: Optional[str] = None


class TrainerSummary(BaseModel):
    id: UUID
    full_name: str
    specialization: Optional[str] = None

    model_config = {"from_attributes": True}


class SubscriptionSummary(BaseModel):
    id: UUID
    plan_name: str
    start_date: date
    end_date: date
    status: str
    final_price_paise: int
    amount_paid_paise: int
    outstanding_balance_paise: int

    model_config = {"from_attributes": True}


class MemberOut(BaseModel):
    id: UUID
    member_code: str
    full_name: str
    email: str
    phone: str
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    profile_photo_url: Optional[str] = None
    address: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    registration_date: date
    fitness_goals: Optional[str] = None
    medical_notes: Optional[str] = None
    assigned_trainer_id: Optional[UUID] = None
    trainer: Optional[TrainerSummary] = None
    status: str
    is_archived: bool
    created_at: datetime
    active_subscription: Optional[SubscriptionSummary] = None

    model_config = {"from_attributes": True}


class MemberListOut(BaseModel):
    items: List[MemberOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class MemberImportSummary(BaseModel):
    total_processed: int
    imported_count: int
    duplicates_skipped: int
    errors: List[str] = []


class MemberTimelineEvent(BaseModel):
    id: UUID
    event_type: str  # registration, subscription_purchased, subscription_renewed, payment_recorded, plan_assigned, status_changed
    title: str
    description: str
    timestamp: datetime
    metadata: Optional[dict[str, Any]] = None
