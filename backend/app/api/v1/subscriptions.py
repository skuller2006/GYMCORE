from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID

from app.core.database import get_db
from app.core.dependencies import RequireAdminOrStaff, CurrentUser
from app.services.membership import MembershipService
from app.schemas.membership import (
    SubscriptionCreate,
    SubscriptionRenew,
    SubscriptionFreezeRequest,
    SubscriptionUnfreezeRequest,
    SubscriptionOut,
    MembershipFreezeOut,
)

router = APIRouter(prefix="/subscriptions", tags=["Subscriptions"])


@router.post("", response_model=SubscriptionOut, dependencies=[RequireAdminOrStaff])
async def purchase_subscription(
    data: SubscriptionCreate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Purchase a new gym membership subscription with auto-invoice generation."""
    return await MembershipService.purchase_subscription(db, data, current_user)


@router.post("/{sub_id}/renew", response_model=SubscriptionOut, dependencies=[RequireAdminOrStaff])
async def renew_subscription(
    sub_id: UUID,
    data: SubscriptionRenew,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Renew an existing subscription with early renewal options."""
    return await MembershipService.renew_subscription(db, sub_id, data, current_user)


@router.post("/{sub_id}/freeze", response_model=MembershipFreezeOut, dependencies=[RequireAdminOrStaff])
async def freeze_subscription(
    sub_id: UUID,
    data: SubscriptionFreezeRequest,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Freeze a subscription temporarily and update status."""
    return await MembershipService.freeze_subscription(db, sub_id, data, current_user)


@router.post("/{sub_id}/unfreeze", response_model=SubscriptionOut, dependencies=[RequireAdminOrStaff])
async def unfreeze_subscription(
    sub_id: UUID,
    data: SubscriptionUnfreezeRequest,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Unfreeze subscription and automatically extend expiry by frozen days."""
    return await MembershipService.unfreeze_subscription(db, sub_id, data, current_user)


@router.get("/{sub_id}", response_model=SubscriptionOut)
async def get_subscription(
    sub_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve subscription details, including audit history and freeze records."""
    return await MembershipService.get_subscription_by_id(db, sub_id)
