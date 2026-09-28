from typing import Optional, List, Tuple
from uuid import UUID
from datetime import date, datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, or_
from sqlalchemy.orm import selectinload
from fastapi import HTTPException, status

from app.models.payment import Payment, PaymentAdjustment, Invoice, InvoiceItem
from app.models.membership import Subscription
from app.models.member import Member
from app.models.user import User
from app.schemas.payment import (
    PaymentCreate,
    PaymentAdjustmentCreate,
    PaymentOut,
    InvoiceOut,
    InvoiceItemOut,
    PaymentAdjustmentOut,
)


class PaymentService:
    @staticmethod
    async def generate_transaction_ref(db: AsyncSession) -> str:
        stmt = select(func.count(Payment.id))
        count = (await db.execute(stmt)).scalar() or 0
        now = datetime.now(timezone.utc)
        return f"PAY-{now.year}-{1001 + count}"

    @classmethod
    async def record_payment(
        cls,
        db: AsyncSession,
        data: PaymentCreate,
        current_user: User,
    ) -> PaymentOut:
        """Record full or partial payment, update balances and invoices in a transaction."""
        # 1. Fetch Member
        member_stmt = select(Member).where(Member.id == data.member_id, Member.is_archived == False)
        member = (await db.execute(member_stmt)).scalar_one_or_none()
        if not member:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active member not found.")

        # 2. Fetch Subscription if specified or find member's latest active subscription with dues
        sub: Optional[Subscription] = None
        if data.subscription_id:
            sub_stmt = select(Subscription).where(Subscription.id == data.subscription_id)
            sub = (await db.execute(sub_stmt)).scalar_one_or_none()
        elif not data.invoice_id:
            sub_stmt = (
                select(Subscription)
                .where(Subscription.member_id == member.id, Subscription.outstanding_balance_paise > 0)
                .order_by(desc(Subscription.created_at))
            )
            sub = (await db.execute(sub_stmt)).scalars().first()

        # 3. Fetch or match Invoice
        invoice: Optional[Invoice] = None
        if data.invoice_id:
            inv_stmt = select(Invoice).where(Invoice.id == data.invoice_id)
            invoice = (await db.execute(inv_stmt)).scalar_one_or_none()
        elif sub:
            inv_stmt = select(Invoice).where(Invoice.subscription_id == sub.id)
            invoice = (await db.execute(inv_stmt)).scalars().first()

        # 4. Generate transaction reference if missing
        tx_ref = data.transaction_reference or await cls.generate_transaction_ref(db)

        # 5. Create Payment entity
        payment = Payment(
            member_id=member.id,
            subscription_id=sub.id if sub else None,
            invoice_id=invoice.id if invoice else None,
            amount_paise=data.amount_paise,
            currency="INR",
            payment_method=data.payment_method,
            transaction_reference=tx_ref,
            payment_date=data.payment_date or date.today(),
            status="completed",
            notes=data.notes,
            created_by=current_user.id,
        )
        db.add(payment)
        await db.flush()

        # 6. Update Subscription balances
        if sub:
            sub.amount_paid_paise += data.amount_paise
            sub.outstanding_balance_paise = max(0, sub.final_price_paise - sub.amount_paid_paise)
            db.add(sub)

        # 7. Update Invoice balances and status
        if invoice:
            invoice.amount_paid_paise += data.amount_paise
            if invoice.amount_paid_paise >= invoice.total_paise:
                invoice.status = "paid"
            else:
                invoice.status = "partially_paid"
            db.add(invoice)

        await db.commit()
        await db.refresh(payment)

        return PaymentOut(
            id=payment.id,
            member_id=payment.member_id,
            subscription_id=payment.subscription_id,
            invoice_id=payment.invoice_id,
            amount_paise=payment.amount_paise,
            currency=payment.currency,
            payment_method=payment.payment_method,
            transaction_reference=payment.transaction_reference,
            payment_date=payment.payment_date,
            status=payment.status,
            notes=payment.notes,
            created_at=payment.created_at,
            member_name=member.full_name,
            member_code=member.member_code,
        )

    @classmethod
    async def record_adjustment(
        cls,
        db: AsyncSession,
        payment_id: UUID,
        data: PaymentAdjustmentCreate,
        current_user: User,
    ) -> PaymentAdjustmentOut:
        """Process refund or correction against a payment record."""
        stmt = select(Payment).where(Payment.id == payment_id)
        payment = (await db.execute(stmt)).scalar_one_or_none()
        if not payment:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment record not found.")

        if data.amount_paise > payment.amount_paise:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Adjustment amount cannot exceed original payment amount.",
            )

        adj = PaymentAdjustment(
            payment_id=payment.id,
            adjustment_type=data.adjustment_type,
            amount_paise=data.amount_paise,
            reason=data.reason,
            created_by=current_user.id,
        )
        db.add(adj)

        if data.adjustment_type == "refund" and data.amount_paise == payment.amount_paise:
            payment.status = "refunded"
            db.add(payment)

        # Reverse on subscription if exists
        if payment.subscription_id:
            sub = (await db.execute(select(Subscription).where(Subscription.id == payment.subscription_id))).scalar_one_or_none()
            if sub:
                sub.amount_paid_paise = max(0, sub.amount_paid_paise - data.amount_paise)
                sub.outstanding_balance_paise = max(0, sub.final_price_paise - sub.amount_paid_paise)
                db.add(sub)

        await db.commit()
        await db.refresh(adj)

        return PaymentAdjustmentOut(
            id=adj.id,
            payment_id=adj.payment_id,
            adjustment_type=adj.adjustment_type,
            amount_paise=adj.amount_paise,
            reason=adj.reason,
            created_at=adj.created_at,
        )

    @staticmethod
    async def list_payments(
        db: AsyncSession,
        member_id: Optional[UUID] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[PaymentOut], int]:
        stmt = (
            select(Payment)
            .options(selectinload(Payment.member), selectinload(Payment.adjustments))
            .order_by(desc(Payment.payment_date), desc(Payment.created_at))
        )
        if member_id:
            stmt = stmt.where(Payment.member_id == member_id)

        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = (await db.execute(count_stmt)).scalar() or 0

        stmt = stmt.offset((page - 1) * page_size).limit(page_size)
        res = await db.execute(stmt)
        payments = res.scalars().all()

        results = []
        for p in payments:
            adjs = [
                PaymentAdjustmentOut(
                    id=a.id,
                    payment_id=a.payment_id,
                    adjustment_type=a.adjustment_type,
                    amount_paise=a.amount_paise,
                    reason=a.reason,
                    created_at=a.created_at,
                )
                for a in p.adjustments or []
            ]
            results.append(
                PaymentOut(
                    id=p.id,
                    member_id=p.member_id,
                    subscription_id=p.subscription_id,
                    invoice_id=p.invoice_id,
                    amount_paise=p.amount_paise,
                    currency=p.currency,
                    payment_method=p.payment_method,
                    transaction_reference=p.transaction_reference,
                    payment_date=p.payment_date,
                    status=p.status,
                    notes=p.notes,
                    created_at=p.created_at,
                    member_name=p.member.full_name if p.member else "Unknown Member",
                    member_code=p.member.member_code if p.member else "N/A",
                    adjustments=adjs,
                )
            )

        return results, total

    @staticmethod
    async def get_invoice_by_id(db: AsyncSession, invoice_id: UUID) -> InvoiceOut:
        stmt = (
            select(Invoice)
            .options(selectinload(Invoice.member), selectinload(Invoice.items))
            .where(Invoice.id == invoice_id)
        )
        invoice = (await db.execute(stmt)).scalar_one_or_none()
        if not invoice:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found.")

        member = invoice.member
        return InvoiceOut(
            id=invoice.id,
            invoice_number=invoice.invoice_number,
            member_id=invoice.member_id,
            subscription_id=invoice.subscription_id,
            invoice_date=invoice.invoice_date,
            due_date=invoice.due_date,
            subtotal_paise=invoice.subtotal_paise,
            discount_paise=invoice.discount_paise,
            tax_paise=invoice.tax_paise,
            total_paise=invoice.total_paise,
            amount_paid_paise=invoice.amount_paid_paise,
            status=invoice.status,
            notes=invoice.notes,
            created_at=invoice.created_at,
            member_name=member.full_name if member else "Member",
            member_code=member.member_code if member else "N/A",
            member_phone=member.phone if member else None,
            member_email=member.email if member else None,
            member_address=member.address if member else None,
            items=[
                InvoiceItemOut(
                    id=it.id,
                    description=it.description,
                    quantity=it.quantity,
                    unit_price_paise=it.unit_price_paise,
                    total_paise=it.total_paise,
                )
                for it in invoice.items or []
            ],
        )

    @staticmethod
    async def list_invoices(
        db: AsyncSession,
        member_id: Optional[UUID] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[InvoiceOut], int]:
        stmt = (
            select(Invoice)
            .options(selectinload(Invoice.member), selectinload(Invoice.items))
            .order_by(desc(Invoice.invoice_date), desc(Invoice.created_at))
        )
        if member_id:
            stmt = stmt.where(Invoice.member_id == member_id)

        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = (await db.execute(count_stmt)).scalar() or 0

        stmt = stmt.offset((page - 1) * page_size).limit(page_size)
        invoices = (await db.execute(stmt)).scalars().all()

        results = []
        for inv in invoices:
            member = inv.member
            results.append(
                InvoiceOut(
                    id=inv.id,
                    invoice_number=inv.invoice_number,
                    member_id=inv.member_id,
                    subscription_id=inv.subscription_id,
                    invoice_date=inv.invoice_date,
                    due_date=inv.due_date,
                    subtotal_paise=inv.subtotal_paise,
                    discount_paise=inv.discount_paise,
                    tax_paise=inv.tax_paise,
                    total_paise=inv.total_paise,
                    amount_paid_paise=inv.amount_paid_paise,
                    status=inv.status,
                    notes=inv.notes,
                    created_at=inv.created_at,
                    member_name=member.full_name if member else "Member",
                    member_code=member.member_code if member else "N/A",
                    member_phone=member.phone if member else None,
                    member_email=member.email if member else None,
                    member_address=member.address if member else None,
                    items=[
                        InvoiceItemOut(
                            id=it.id,
                            description=it.description,
                            quantity=it.quantity,
                            unit_price_paise=it.unit_price_paise,
                            total_paise=it.total_paise,
                        )
                        for it in inv.items or []
                    ],
                )
            )

        return results, total
