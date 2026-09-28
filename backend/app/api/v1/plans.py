from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List
from uuid import UUID

from app.core.database import get_db
from app.core.dependencies import RequireAdmin, CurrentUser
from app.services.membership import MembershipService
from app.schemas.membership import PlanCreate, PlanUpdate, PlanOut

router = APIRouter(prefix="/plans", tags=["Membership Plans"])


@router.post("", response_model=PlanOut, dependencies=[RequireAdmin])
async def create_plan(
    data: PlanCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new membership tier (Admin only)."""
    return await MembershipService.create_plan(db, data)


@router.get("", response_model=List[PlanOut])
async def list_plans(
    only_active: bool = Query(False, description="Filter for active plans only"),
    db: AsyncSession = Depends(get_db),
):
    """List all available membership plans."""
    return await MembershipService.list_plans(db, only_active=only_active)


@router.get("/{plan_id}", response_model=PlanOut)
async def get_plan(
    plan_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get membership plan details by ID."""
    return await MembershipService.get_plan_by_id(db, plan_id)


@router.patch("/{plan_id}", response_model=PlanOut, dependencies=[RequireAdmin])
async def update_plan(
    plan_id: UUID,
    data: PlanUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update membership plan details or active status (Admin only)."""
    return await MembershipService.update_plan(db, plan_id, data)
