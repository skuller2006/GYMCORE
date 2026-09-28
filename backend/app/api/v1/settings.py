from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import CurrentUser, RequireAdmin, RequireAdminOrStaff
from app.schemas.settings import AllSettingsOut, AllSettingsUpdate
from app.services.settings import SettingsService

router = APIRouter(prefix="/settings", tags=["Gym Settings"])


@router.get("", response_model=AllSettingsOut)
async def get_settings(
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = None,
):
    """Retrieve full gym business profile, currency, policies, and invoicing configuration."""
    return await SettingsService.get_all_settings(db)


@router.patch("", response_model=AllSettingsOut, dependencies=[RequireAdmin])
async def update_settings(
    data: AllSettingsUpdate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Admin-only: Update gym business profile, rules, and invoice settings."""
    return await SettingsService.update_settings(db, data, user_id=current_user.id)
