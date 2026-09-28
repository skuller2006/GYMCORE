from pydantic import BaseModel
from typing import List, Optional
from uuid import UUID
from datetime import date


class DashboardKPIs(BaseModel):
    total_members: int
    active_memberships: int
    expiring_soon_count: int
    expired_memberships: int
    revenue_collected_paise: int
    revenue_month_paise: int
    outstanding_balance_paise: int
    total_expenses_paise: int
    expenses_month_paise: int
    operating_surplus_paise: int


class RevenueTrendItem(BaseModel):
    month: str
    month_key: str
    revenue_paise: int
    expenses_paise: int
    surplus_paise: int


class PlanDistributionItem(BaseModel):
    plan_id: UUID
    plan_name: str
    member_count: int
    percentage: float


class RecentSubscriptionItem(BaseModel):
    id: UUID
    member_name: str
    member_code: str
    plan_name: str
    start_date: date
    amount_paise: int
    status: str


class ExpiringSoonItem(BaseModel):
    subscription_id: UUID
    member_id: UUID
    member_name: str
    member_code: str
    member_phone: Optional[str] = None
    plan_name: str
    end_date: date
    days_remaining: int


class DashboardOverviewOut(BaseModel):
    kpis: DashboardKPIs
    revenue_trends: List[RevenueTrendItem]
    plan_distribution: List[PlanDistributionItem]
    recent_subscriptions: List[RecentSubscriptionItem]
    expiring_soon: List[ExpiringSoonItem]
