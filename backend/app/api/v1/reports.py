from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.dependencies import RequireStaff
from app.services.reports import ReportsService

router = APIRouter(prefix="/reports", tags=["Reports & Data Exports"])


@router.get("/members/csv", dependencies=[RequireStaff])
async def export_members_csv(db: AsyncSession = Depends(get_db)):
    """Export complete member roster with plan status to CSV."""
    csv_data = await ReportsService.export_members_csv(db)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=gymcore_members_roster.csv"},
    )


@router.get("/payments/csv", dependencies=[RequireStaff])
async def export_payments_csv(db: AsyncSession = Depends(get_db)):
    """Export complete financial payments ledger with GST invoice numbers to CSV."""
    csv_data = await ReportsService.export_payments_csv(db)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=gymcore_payments_ledger.csv"},
    )


@router.get("/expenses/csv", dependencies=[RequireStaff])
async def export_expenses_csv(db: AsyncSession = Depends(get_db)):
    """Export gym operational expenses (rent, utilities, overheads) to CSV."""
    csv_data = await ReportsService.export_expenses_csv(db)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=gymcore_operating_expenses.csv"},
    )


@router.get("/subscriptions/csv", dependencies=[RequireStaff])
async def export_subscriptions_csv(db: AsyncSession = Depends(get_db)):
    """Export subscriptions lifecycle, balances, and expiration schedule to CSV."""
    csv_data = await ReportsService.export_subscriptions_csv(db)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=gymcore_subscriptions_audit.csv"},
    )
