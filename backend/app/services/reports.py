import io
import csv
from datetime import date
from typing import Dict, Any, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import joinedload

from app.models.member import Member
from app.models.payment import Payment, Invoice
from app.models.expense import Expense, ExpenseCategory
from app.models.membership import Subscription, MembershipPlan


class ReportsService:
    @staticmethod
    async def export_members_csv(db: AsyncSession) -> str:
        stmt = (
            select(Member)
            .options(
                joinedload(Member.subscriptions).joinedload(Subscription.plan),
                joinedload(Member.trainer),
            )
            .order_by(Member.member_code)
        )
        members = (await db.execute(stmt)).unique().scalars().all()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Member Code",
            "Full Name",
            "Email",
            "Phone",
            "Status",
            "Registration Date",
            "Active Plan",
            "Plan Expiry",
            "Emergency Contact",
            "Emergency Phone",
            "Fitness Goals",
        ])

        today = date.today()
        for m in members:
            active_sub = next(
                (s for s in m.subscriptions if s.status in ("active", "expiring_soon") and s.end_date >= today),
                None,
            )
            writer.writerow([
                m.member_code,
                m.full_name,
                m.email,
                m.phone,
                m.status,
                str(m.registration_date) if m.registration_date else "",
                active_sub.plan.name if (active_sub and active_sub.plan) else "None",
                str(active_sub.end_date) if active_sub else "N/A",
                m.emergency_contact_name or "",
                m.emergency_contact_phone or "",
                m.fitness_goals or "",
            ])
        return output.getvalue()

    @staticmethod
    async def export_payments_csv(db: AsyncSession) -> str:
        stmt = (
            select(Payment)
            .options(joinedload(Payment.member), joinedload(Payment.invoice))
            .order_by(Payment.payment_date.desc(), Payment.created_at.desc())
        )
        payments = (await db.execute(stmt)).scalars().all()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Payment ID",
            "Date",
            "Member Code",
            "Member Name",
            "Amount (INR)",
            "Payment Method",
            "Reference / UTR",
            "Status",
            "Invoice Number",
        ])

        for p in payments:
            writer.writerow([
                str(p.id),
                str(p.payment_date),
                p.member.member_code if p.member else "",
                p.member.full_name if p.member else "",
                f"{p.amount_paise / 100:.2f}",
                p.payment_method,
                p.transaction_reference or "",
                p.status,
                p.invoice.invoice_number if p.invoice else "",
            ])
        return output.getvalue()

    @staticmethod
    async def export_expenses_csv(db: AsyncSession) -> str:
        stmt = (
            select(Expense)
            .options(joinedload(Expense.category))
            .where(Expense.is_archived == False)
            .order_by(Expense.expense_date.desc(), Expense.created_at.desc())
        )
        expenses = (await db.execute(stmt)).scalars().all()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Expense ID",
            "Date",
            "Category",
            "Description",
            "Amount (INR)",
            "Payment Method",
            "Vendor / Payee",
            "Receipt URL",
        ])

        for e in expenses:
            writer.writerow([
                str(e.id),
                str(e.expense_date),
                e.category.name if e.category else "Operating",
                e.description,
                f"{e.amount_paise / 100:.2f}",
                e.payment_method or "cash",
                e.vendor or "",
                e.receipt_url or "",
            ])
        return output.getvalue()

    @staticmethod
    async def export_subscriptions_csv(db: AsyncSession) -> str:
        stmt = (
            select(Subscription)
            .options(joinedload(Subscription.member), joinedload(Subscription.plan))
            .order_by(Subscription.end_date.desc())
        )
        subs = (await db.execute(stmt)).scalars().all()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Subscription ID",
            "Member Code",
            "Member Name",
            "Plan Name",
            "Start Date",
            "End Date",
            "Price (INR)",
            "Amount Paid (INR)",
            "Outstanding Dues (INR)",
            "Status",
        ])

        for s in subs:
            writer.writerow([
                str(s.id),
                s.member.member_code if s.member else "",
                s.member.full_name if s.member else "",
                s.plan.name if s.plan else "Custom",
                str(s.start_date),
                str(s.end_date),
                f"{s.final_price_paise / 100:.2f}",
                f"{s.amount_paid_paise / 100:.2f}",
                f"{s.outstanding_balance_paise / 100:.2f}",
                s.status,
            ])
        return output.getvalue()
