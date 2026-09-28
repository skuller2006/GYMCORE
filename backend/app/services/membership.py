from typing import Optional, List, Tuple
from uuid import UUID
from datetime import date, datetime, timedelta, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, update
from sqlalchemy.orm import selectinload
from fastapi import HTTPException, status

from app.models.membership import MembershipPlan, Subscription, SubscriptionHistory, MembershipFreeze
from app.models.member import Member
from app.models.payment import Invoice, InvoiceItem
from app.models.settings import GymSettings
from app.models.user import User
from app.schemas.membership import (
    PlanCreate,
    PlanUpdate,
    SubscriptionCreate,
    SubscriptionRenew,
    SubscriptionFreezeRequest,
    SubscriptionUnfreezeRequest,
)


class MembershipService:
    # ─── Plan Management ───

    @staticmethod
    async def create_plan(db: AsyncSession, data: PlanCreate) -> MembershipPlan:
        """Create a new membership plan."""
        plan = MembershipPlan(
            name=data.name,
            description=data.description,
            duration_days=data.duration_days,
            base_price_paise=data.base_price_paise,
            joining_fee_paise=data.joining_fee_paise,
            benefits=data.benefits or [],
            is_active=data.is_active,
        )
        db.add(plan)
        await db.commit()
        await db.refresh(plan)
        return plan

    @staticmethod
    async def get_plan_by_id(db: AsyncSession, plan_id: UUID) -> MembershipPlan:
        stmt = select(MembershipPlan).where(MembershipPlan.id == plan_id)
        res = await db.execute(stmt)
        plan = res.scalar_one_or_none()
        if not plan:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan not found.")
        return plan

    @classmethod
    async def update_plan(cls, db: AsyncSession, plan_id: UUID, data: PlanUpdate) -> MembershipPlan:
        plan = await cls.get_plan_by_id(db, plan_id)
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(plan, field, value)
        db.add(plan)
        await db.commit()
        await db.refresh(plan)
        return plan

    @staticmethod
    async def list_plans(db: AsyncSession, only_active: bool = False) -> List[MembershipPlan]:
        stmt = select(MembershipPlan).order_by(MembershipPlan.duration_days)
        if only_active:
            stmt = stmt.where(MembershipPlan.is_active == True)
        res = await db.execute(stmt)
        return list(res.scalars().all())

    # ─── Subscription Lifecycle ───

    @classmethod
    async def purchase_subscription(
        cls,
        db: AsyncSession,
        data: SubscriptionCreate,
        current_user: User,
    ) -> Subscription:
        """Purchase a new subscription, calculate pricing, generate tax invoice, and log audit."""
        # 1. Fetch Member
        member_stmt = select(Member).where(Member.id == data.member_id, Member.is_archived == False)
        member = (await db.execute(member_stmt)).scalar_one_or_none()
        if not member:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active member not found.")

        # 2. Fetch Plan
        plan = await cls.get_plan_by_id(db, data.plan_id)
        if not plan.is_active:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected plan is inactive.")

        # 3. Dates & Pricing
        start_date = data.start_date or date.today()
        end_date = start_date + timedelta(days=plan.duration_days)

        original_price = plan.base_price_paise + plan.joining_fee_paise
        discount = min(data.discount_amount_paise, original_price)
        final_price = original_price - discount

        # Determine initial status
        today = date.today()
        if end_date < today:
            sub_status = "expired"
        elif (end_date - today).days <= 7:
            sub_status = "expiring_soon"
        else:
            sub_status = "active"

        subscription = Subscription(
            member_id=member.id,
            plan_id=plan.id,
            start_date=start_date,
            end_date=end_date,
            original_price_paise=original_price,
            discount_amount_paise=discount,
            final_price_paise=final_price,
            amount_paid_paise=0,
            outstanding_balance_paise=final_price,
            status=sub_status,
            created_by=current_user.id,
        )
        db.add(subscription)
        await db.flush()

        # 4. Generate Auto Invoice
        invoice_number = await cls._generate_invoice_number(db)
        # Tax Calculation (e.g. 18% GST standard on gym services, derived or configured)
        tax_paise = int(round(final_price * 0.18 / 1.18))  # Inclusive tax portion
        subtotal_paise = final_price - tax_paise

        invoice = Invoice(
            invoice_number=invoice_number,
            member_id=member.id,
            subscription_id=subscription.id,
            invoice_date=today,
            due_date=start_date + timedelta(days=7),
            subtotal_paise=subtotal_paise,
            discount_paise=discount,
            tax_paise=tax_paise,
            total_paise=final_price,
            amount_paid_paise=0,
            status="issued",
            notes=f"Generated for {plan.name} subscription ({subscription.start_date} to {subscription.end_date})",
            created_by=current_user.id,
        )
        db.add(invoice)
        await db.flush()

        # Add invoice item
        item = InvoiceItem(
            invoice_id=invoice.id,
            description=f"{plan.name} ({plan.duration_days} Days access)",
            quantity=1,
            unit_price_paise=final_price,
            total_paise=final_price,
        )
        db.add(item)

        # 5. History Audit Entry
        history = SubscriptionHistory(
            subscription_id=subscription.id,
            action="created",
            details={
                "plan_name": plan.name,
                "start_date": start_date.isoformat(),
                "end_date": end_date.isoformat(),
                "price_paise": final_price,
                "notes": data.notes,
            },
            performed_by=current_user.id,
        )
        db.add(history)

        await db.commit()
        await db.refresh(subscription)
        return subscription

    @classmethod
    async def renew_subscription(
        cls,
        db: AsyncSession,
        current_sub_id: UUID,
        data: SubscriptionRenew,
        current_user: User,
    ) -> Subscription:
        """Renew a membership subscription according to configured early renewal policies."""
        old_sub = await cls.get_subscription_by_id(db, current_sub_id)
        plan_id = data.plan_id or old_sub.plan_id
        plan = await cls.get_plan_by_id(db, plan_id)

        # Determine start date
        today = date.today()
        if data.start_mode == "on_expiry":
            # If current sub hasn't expired yet, start right after current end date
            start_date = old_sub.end_date if old_sub.end_date >= today else today
        elif data.start_mode == "immediate":
            start_date = today
        elif data.start_mode == "custom" and data.custom_start_date:
            start_date = data.custom_start_date
        else:
            start_date = today

        end_date = start_date + timedelta(days=plan.duration_days)
        original_price = plan.base_price_paise  # Renewal usually excludes joining fee
        discount = min(data.discount_amount_paise, original_price)
        final_price = original_price - discount

        new_sub = Subscription(
            member_id=old_sub.member_id,
            plan_id=plan.id,
            start_date=start_date,
            end_date=end_date,
            original_price_paise=original_price,
            discount_amount_paise=discount,
            final_price_paise=final_price,
            amount_paid_paise=0,
            outstanding_balance_paise=final_price,
            status="active" if end_date >= today else "expired",
            created_by=current_user.id,
        )
        db.add(new_sub)
        await db.flush()

        # Generate Invoice for Renewal
        inv_num = await cls._generate_invoice_number(db)
        tax_paise = int(round(final_price * 0.18 / 1.18))
        subtotal_paise = final_price - tax_paise

        invoice = Invoice(
            invoice_number=inv_num,
            member_id=old_sub.member_id,
            subscription_id=new_sub.id,
            invoice_date=today,
            due_date=start_date + timedelta(days=7),
            subtotal_paise=subtotal_paise,
            discount_paise=discount,
            tax_paise=tax_paise,
            total_paise=final_price,
            amount_paid_paise=0,
            status="issued",
            notes=f"Renewal for {plan.name} ({start_date} to {end_date})",
            created_by=current_user.id,
        )
        db.add(invoice)
        await db.flush()

        db.add(InvoiceItem(
            invoice_id=invoice.id,
            description=f"Renewal: {plan.name} ({plan.duration_days} Days)",
            quantity=1,
            unit_price_paise=final_price,
            total_paise=final_price,
        ))

        # Audit both subscriptions
        db.add(SubscriptionHistory(
            subscription_id=old_sub.id,
            action="renewed",
            details={"renewed_into_subscription_id": str(new_sub.id)},
            performed_by=current_user.id,
        ))
        db.add(SubscriptionHistory(
            subscription_id=new_sub.id,
            action="created_via_renewal",
            details={"renewed_from_subscription_id": str(old_sub.id), "plan_name": plan.name},
            performed_by=current_user.id,
        ))

        await db.commit()
        await db.refresh(new_sub)
        return new_sub

    @classmethod
    async def freeze_subscription(
        cls,
        db: AsyncSession,
        subscription_id: UUID,
        data: SubscriptionFreezeRequest,
        current_user: User,
    ) -> MembershipFreeze:
        """Freeze a subscription according to gym policies."""
        sub = await cls.get_subscription_by_id(db, subscription_id)
        if sub.status not in ("active", "expiring_soon"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot freeze a subscription with status '{sub.status}'.",
            )

        freeze = MembershipFreeze(
            subscription_id=sub.id,
            freeze_start_date=data.freeze_start_date,
            freeze_end_date=data.freeze_end_date,
            reason=data.reason,
            days_frozen=0,
            status="active",
            created_by=current_user.id,
        )
        db.add(freeze)

        sub.status = "frozen"
        db.add(sub)

        db.add(SubscriptionHistory(
            subscription_id=sub.id,
            action="frozen",
            details={
                "freeze_start_date": data.freeze_start_date.isoformat(),
                "planned_end_date": data.freeze_end_date.isoformat() if data.freeze_end_date else None,
                "reason": data.reason,
            },
            performed_by=current_user.id,
        ))

        await db.commit()
        await db.refresh(freeze)
        return freeze

    @classmethod
    async def unfreeze_subscription(
        cls,
        db: AsyncSession,
        subscription_id: UUID,
        data: SubscriptionUnfreezeRequest,
        current_user: User,
    ) -> Subscription:
        """Unfreeze subscription and optionally extend expiry by days frozen."""
        sub = await cls.get_subscription_by_id(db, subscription_id)
        if sub.status != "frozen":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Subscription is not frozen.")

        # Find active freeze
        stmt = select(MembershipFreeze).where(
            MembershipFreeze.subscription_id == sub.id,
            MembershipFreeze.status == "active",
        )
        freeze = (await db.execute(stmt)).scalar_one_or_none()
        if not freeze:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active freeze found.")

        unfreeze_date = data.unfreeze_date or date.today()
        days_frozen = max(1, (unfreeze_date - freeze.freeze_start_date).days)

        freeze.status = "completed"
        freeze.freeze_end_date = unfreeze_date
        freeze.days_frozen = days_frozen

        # Automatically extend subscription end date
        extended_end_date = sub.end_date + timedelta(days=days_frozen)
        freeze.extended_end_date = extended_end_date
        sub.end_date = extended_end_date
        sub.status = "active"

        db.add(freeze)
        db.add(sub)

        db.add(SubscriptionHistory(
            subscription_id=sub.id,
            action="unfrozen",
            details={
                "unfreeze_date": unfreeze_date.isoformat(),
                "days_frozen": days_frozen,
                "new_end_date": extended_end_date.isoformat(),
            },
            performed_by=current_user.id,
        ))

        await db.commit()
        await db.refresh(sub)
        return sub

    @staticmethod
    async def get_subscription_by_id(db: AsyncSession, sub_id: UUID) -> Subscription:
        stmt = (
            select(Subscription)
            .options(
                selectinload(Subscription.plan),
                selectinload(Subscription.history),
                selectinload(Subscription.freezes),
            )
            .where(Subscription.id == sub_id)
        )
        res = await db.execute(stmt)
        sub = res.scalar_one_or_none()
        if not sub:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subscription not found.")
        return sub

    @staticmethod
    async def _generate_invoice_number(db: AsyncSession) -> str:
        """Sequential unique invoice number generator."""
        stmt = select(func.count(Invoice.id))
        res = await db.execute(stmt)
        count = res.scalar() or 0
        return f"GC-INV-{1001 + count}"
