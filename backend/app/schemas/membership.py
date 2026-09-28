from pydantic import BaseModel, Field
from typing import Optional, List, Any
from uuid import UUID
from datetime import date, datetime


# ─── Membership Plan Schemas ───

class PlanBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    description: Optional[str] = None
    duration_days: int = Field(..., gt=0, description="Duration in days")
    base_price_paise: int = Field(..., ge=0, description="Base price in integer paise")
    joining_fee_paise: int = Field(default=0, ge=0, description="Joining fee in paise")
    benefits: Optional[List[str]] = None
    is_active: bool = True


class PlanCreate(PlanBase):
    pass


class PlanUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    description: Optional[str] = None
    duration_days: Optional[int] = Field(None, gt=0)
    base_price_paise: Optional[int] = Field(None, ge=0)
    joining_fee_paise: Optional[int] = Field(None, ge=0)
    benefits: Optional[List[str]] = None
    is_active: Optional[bool] = None


class PlanOut(PlanBase):
    id: UUID
    created_at: datetime
    active_subscriptions_count: Optional[int] = 0

    model_config = {"from_attributes": True}


# ─── Subscription Schemas ───

class SubscriptionCreate(BaseModel):
    member_id: UUID
    plan_id: UUID
    start_date: Optional[date] = None
    discount_amount_paise: int = Field(default=0, ge=0)
    notes: Optional[str] = None


class SubscriptionRenew(BaseModel):
    plan_id: Optional[UUID] = None  # None means renew same plan
    start_mode: str = Field(default="on_expiry", pattern="^(on_expiry|immediate|custom)$")
    custom_start_date: Optional[date] = None
    discount_amount_paise: int = Field(default=0, ge=0)
    notes: Optional[str] = None


class SubscriptionFreezeRequest(BaseModel):
    freeze_start_date: date
    freeze_end_date: Optional[date] = None
    reason: Optional[str] = None


class SubscriptionUnfreezeRequest(BaseModel):
    unfreeze_date: Optional[date] = None


class SubscriptionHistoryOut(BaseModel):
    id: UUID
    action: str
    details: Optional[dict[str, Any]] = None
    performed_by: Optional[UUID] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class MembershipFreezeOut(BaseModel):
    id: UUID
    freeze_start_date: date
    freeze_end_date: Optional[date] = None
    reason: Optional[str] = None
    days_frozen: int
    extended_end_date: Optional[date] = None
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SubscriptionOut(BaseModel):
    id: UUID
    member_id: UUID
    plan_id: UUID
    start_date: date
    end_date: date
    original_price_paise: int
    discount_amount_paise: int
    final_price_paise: int
    amount_paid_paise: int
    outstanding_balance_paise: int
    status: str
    created_at: datetime
    plan: Optional[PlanOut] = None
    history: Optional[List[SubscriptionHistoryOut]] = None
    freezes: Optional[List[MembershipFreezeOut]] = None

    model_config = {"from_attributes": True}
