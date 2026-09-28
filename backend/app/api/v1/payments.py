from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional, List
from uuid import UUID

from app.core.database import get_db
from app.core.dependencies import (
    CurrentUser,
    RequireAdminOrStaff,
    RequireAdmin,
)
from app.services.payment import PaymentService
from app.schemas.payment import (
    PaymentCreate,
    PaymentAdjustmentCreate,
    PaymentOut,
    PaymentAdjustmentOut,
    InvoiceOut,
)

router = APIRouter(prefix="/payments", tags=["Payments & Invoicing"])


@router.post("", response_model=PaymentOut, dependencies=[RequireAdminOrStaff])
async def record_payment(
    data: PaymentCreate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Record a member payment, automatically reconciling subscription balance and invoice."""
    return await PaymentService.record_payment(db, data, current_user)


@router.get("", response_model=dict)
async def list_payments(
    member_id: Optional[UUID] = Query(None, description="Filter by member ID"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve payment transaction records with pagination."""
    # Check if regular member is querying someone else's payments
    if "member" in current_user.role_names and not any(r in current_user.role_names for r in ("admin", "receptionist")):
        # Restrict to own member id
        if not member_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Must specify own member ID.")

    payments, total = await PaymentService.list_payments(db, member_id=member_id, page=page, page_size=page_size)
    return {
        "items": payments,
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/{payment_id}/adjustments", response_model=PaymentAdjustmentOut, dependencies=[RequireAdmin])
async def record_adjustment(
    payment_id: UUID,
    data: PaymentAdjustmentCreate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Record a refund or financial correction against a payment record (Admin only)."""
    return await PaymentService.record_adjustment(db, payment_id, data, current_user)


@router.get("/invoices", response_model=dict)
async def list_invoices(
    member_id: Optional[UUID] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """List issued tax invoices and receipts."""
    invoices, total = await PaymentService.list_invoices(db, member_id=member_id, page=page, page_size=page_size)
    return {
        "items": invoices,
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/invoices/{invoice_id}", response_model=InvoiceOut)
async def get_invoice(
    invoice_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve printable tax invoice / receipt details."""
    return await PaymentService.get_invoice_by_id(db, invoice_id)
