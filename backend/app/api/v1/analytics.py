from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List

from app.core.database import get_db
from app.core.dependencies import RequireStaff
from app.schemas.analytics import (
    DashboardOverviewOut,
    RevenueTrendItem,
    PlanDistributionItem,
)
from app.services.analytics import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Business Analytics"])


@router.get("/dashboard", response_model=DashboardOverviewOut, dependencies=[RequireStaff])
async def get_dashboard_overview(
    db: AsyncSession = Depends(get_db),
):
    """Retrieve full executive operations overview: KPIs, monthly trends, distribution, and attention queues."""
    return await AnalyticsService.get_dashboard_overview(db)


@router.get("/revenue-trends", response_model=List[RevenueTrendItem], dependencies=[RequireStaff])
async def get_revenue_trends(
    db: AsyncSession = Depends(get_db),
):
    """Retrieve last 6 months revenue vs operating expenses and surplus trends."""
    overview = await AnalyticsService.get_dashboard_overview(db)
    return overview.revenue_trends


@router.get("/plans-distribution", response_model=List[PlanDistributionItem], dependencies=[RequireStaff])
async def get_plans_distribution(
    db: AsyncSession = Depends(get_db),
):
    """Retrieve active subscription distribution breakdown across membership plans."""
    overview = await AnalyticsService.get_dashboard_overview(db)
    return overview.plan_distribution
