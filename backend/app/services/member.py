import io
import csv
from typing import Optional, List, Tuple
from uuid import UUID
from datetime import date, datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_, desc
from sqlalchemy.orm import selectinload
from fastapi import HTTPException, status

from app.models.member import Member
from app.models.user import User
from app.models.trainer import Trainer
from app.models.membership import Subscription
from app.models.payment import Payment
from app.schemas.member import (
    MemberCreate,
    MemberUpdate,
    MemberOut,
    MemberListOut,
    MemberImportSummary,
    MemberTimelineEvent,
    TrainerSummary,
    SubscriptionSummary,
)


class MemberService:
    @staticmethod
    async def generate_member_code(db: AsyncSession) -> str:
        """Generate next sequential member code like GC-1001."""
        stmt = select(func.count(Member.id))
        res = await db.execute(stmt)
        count = res.scalar() or 0
        return f"GC-{1001 + count}"

    @classmethod
    async def create_member(
        cls,
        db: AsyncSession,
        data: MemberCreate,
        current_user: User,
    ) -> Member:
        """Register a new gym member with duplicate checking and code generation."""
        # 1. Check duplicate email
        stmt = select(Member).where(Member.email == data.email)
        if (await db.execute(stmt)).scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"A member with email '{data.email}' already exists.",
            )

        # 2. Check duplicate phone
        stmt = select(Member).where(Member.phone == data.phone)
        if (await db.execute(stmt)).scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"A member with phone number '{data.phone}' already exists.",
            )

        # 3. Generate sequential code
        member_code = await cls.generate_member_code(db)

        # 4. Create member entity
        member = Member(
            member_code=member_code,
            full_name=data.full_name,
            email=data.email,
            phone=data.phone,
            date_of_birth=data.date_of_birth,
            gender=data.gender,
            profile_photo_url=data.profile_photo_url,
            address=data.address,
            emergency_contact_name=data.emergency_contact_name,
            emergency_contact_phone=data.emergency_contact_phone,
            registration_date=data.registration_date or date.today(),
            fitness_goals=data.fitness_goals,
            medical_notes=data.medical_notes,
            assigned_trainer_id=data.assigned_trainer_id,
            status="active",
            is_archived=False,
            created_by=current_user.id,
        )
        db.add(member)
        await db.commit()
        await db.refresh(member)
        return member

    @staticmethod
    async def get_member_by_id(
        db: AsyncSession,
        member_id: UUID,
        include_archived: bool = True,
    ) -> Member:
        """Fetch member by ID with trainer and active subscription loaded."""
        stmt = (
            select(Member)
            .options(
                selectinload(Member.trainer).selectinload(Trainer.user),
                selectinload(Member.subscriptions).selectinload(Subscription.plan),
            )
            .where(Member.id == member_id)
        )
        if not include_archived:
            stmt = stmt.where(Member.is_archived == False)

        res = await db.execute(stmt)
        member = res.scalar_one_or_none()
        if not member:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Member not found.",
            )
        return member

    @classmethod
    async def update_member(
        cls,
        db: AsyncSession,
        member_id: UUID,
        data: MemberUpdate,
    ) -> Member:
        """Update member details with uniqueness checks."""
        member = await cls.get_member_by_id(db, member_id)

        # Check duplicate email if changed
        if data.email and data.email != member.email:
            stmt = select(Member).where(Member.email == data.email, Member.id != member_id)
            if (await db.execute(stmt)).scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Email '{data.email}' is already in use by another member.",
                )
            member.email = data.email

        # Check duplicate phone if changed
        if data.phone and data.phone != member.phone:
            stmt = select(Member).where(Member.phone == data.phone, Member.id != member_id)
            if (await db.execute(stmt)).scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Phone '{data.phone}' is already in use by another member.",
                )
            member.phone = data.phone

        # Update other fields
        for field, value in data.model_dump(exclude_unset=True).items():
            if field not in ("email", "phone"):
                setattr(member, field, value)

        db.add(member)
        await db.commit()
        await db.refresh(member)
        return member

    @classmethod
    async def archive_member(
        cls,
        db: AsyncSession,
        member_id: UUID,
    ) -> dict:
        """Soft-archive member while strictly preserving financial and subscription records."""
        member = await cls.get_member_by_id(db, member_id)
        member.is_archived = True
        member.status = "archived"
        db.add(member)
        await db.commit()
        return {"message": f"Member {member.member_code} ({member.full_name}) archived successfully."}

    @staticmethod
    async def list_members(
        db: AsyncSession,
        search: Optional[str] = None,
        status_filter: Optional[str] = None,
        trainer_id: Optional[UUID] = None,
        include_archived: bool = False,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[Member], int]:
        """Search and paginate members with multiple filters."""
        stmt = (
            select(Member)
            .options(
                selectinload(Member.trainer).selectinload(Trainer.user),
                selectinload(Member.subscriptions).selectinload(Subscription.plan),
            )
            .order_by(desc(Member.created_at))
        )

        if not include_archived:
            stmt = stmt.where(Member.is_archived == False)

        if status_filter and status_filter != "all":
            stmt = stmt.where(Member.status == status_filter)

        if trainer_id:
            stmt = stmt.where(Member.assigned_trainer_id == trainer_id)

        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Member.full_name.ilike(search_pattern),
                    Member.member_code.ilike(search_pattern),
                    Member.email.ilike(search_pattern),
                    Member.phone.ilike(search_pattern),
                )
            )

        # Count total
        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = (await db.execute(count_stmt)).scalar() or 0

        # Pagination
        stmt = stmt.offset((page - 1) * page_size).limit(page_size)
        res = await db.execute(stmt)
        members = list(res.scalars().all())

        return members, total

    @staticmethod
    def map_member_out(member: Member) -> MemberOut:
        """Helper to map SQLAlchemy Member model to MemberOut schema with active subscription."""
        active_sub = None
        for sub in member.subscriptions or []:
            if sub.status in ("active", "expiring_soon", "frozen"):
                active_sub = SubscriptionSummary(
                    id=sub.id,
                    plan_name=sub.plan.name if sub.plan else "Standard Plan",
                    start_date=sub.start_date,
                    end_date=sub.end_date,
                    status=sub.status,
                    final_price_paise=sub.final_price_paise,
                    amount_paid_paise=sub.amount_paid_paise,
                    outstanding_balance_paise=sub.outstanding_balance_paise,
                )
                break

        trainer_summary = None
        if member.trainer and member.trainer.user:
            trainer_summary = TrainerSummary(
                id=member.trainer.id,
                full_name=member.trainer.user.full_name,
                specialization=member.trainer.specialization,
            )

        return MemberOut(
            id=member.id,
            member_code=member.member_code,
            full_name=member.full_name,
            email=member.email,
            phone=member.phone,
            date_of_birth=member.date_of_birth,
            gender=member.gender,
            profile_photo_url=member.profile_photo_url,
            address=member.address,
            emergency_contact_name=member.emergency_contact_name,
            emergency_contact_phone=member.emergency_contact_phone,
            registration_date=member.registration_date,
            fitness_goals=member.fitness_goals,
            medical_notes=member.medical_notes,
            assigned_trainer_id=member.assigned_trainer_id,
            trainer=trainer_summary,
            status=member.status,
            is_archived=member.is_archived,
            created_at=member.created_at,
            active_subscription=active_sub,
        )

    @classmethod
    async def get_member_timeline(
        cls,
        db: AsyncSession,
        member_id: UUID,
    ) -> List[MemberTimelineEvent]:
        """Aggregate CRM events (Registration, Subscriptions, Payments, Plan Assignments). Strictly NO attendance events."""
        member = await cls.get_member_by_id(db, member_id)
        events: List[MemberTimelineEvent] = []

        # 1. Registration Event
        reg_dt = datetime.combine(member.registration_date, datetime.min.time(), tzinfo=timezone.utc)
        events.append(
            MemberTimelineEvent(
                id=member.id,
                event_type="registration",
                title="Member Registered",
                description=f"{member.full_name} joined GymCore with Member ID {member.member_code}.",
                timestamp=reg_dt,
            )
        )

        # 2. Subscriptions
        stmt = (
            select(Subscription)
            .options(selectinload(Subscription.plan))
            .where(Subscription.member_id == member_id)
            .order_by(desc(Subscription.created_at))
        )
        subs = (await db.execute(stmt)).scalars().all()
        for s in subs:
            plan_name = s.plan.name if s.plan else "Membership Plan"
            events.append(
                MemberTimelineEvent(
                    id=s.id,
                    event_type="subscription_purchased",
                    title=f"Subscribed: {plan_name}",
                    description=f"Valid from {s.start_date} to {s.end_date}. Status: {s.status.upper()}.",
                    timestamp=s.created_at,
                    metadata={"price_paise": s.final_price_paise, "plan_id": str(s.plan_id)},
                )
            )

        # 3. Payments
        stmt = (
            select(Payment)
            .where(Payment.member_id == member_id)
            .order_by(desc(Payment.payment_date))
        )
        payments = (await db.execute(stmt)).scalars().all()
        for p in payments:
            pay_dt = datetime.combine(p.payment_date, datetime.min.time(), tzinfo=timezone.utc)
            events.append(
                MemberTimelineEvent(
                    id=p.id,
                    event_type="payment_recorded",
                    title=f"Payment Received: ₹{p.amount_paise / 100:,.0f}",
                    description=f"Paid via {p.payment_method.upper()}. Ref: {p.transaction_reference or 'N/A'}.",
                    timestamp=pay_dt,
                    metadata={"amount_paise": p.amount_paise, "method": p.payment_method},
                )
            )

        # Sort all events chronologically descending
        events.sort(key=lambda e: e.timestamp, reverse=True)
        return events

    @classmethod
    async def export_members_csv(cls, db: AsyncSession) -> str:
        """Export authorized member records to CSV format."""
        stmt = (
            select(Member)
            .options(
                selectinload(Member.trainer).selectinload(Trainer.user),
                selectinload(Member.subscriptions).selectinload(Subscription.plan),
            )
            .where(Member.is_archived == False)
            .order_by(Member.member_code)
        )
        members = (await db.execute(stmt)).scalars().all()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Member Code",
            "Full Name",
            "Email",
            "Phone",
            "Gender",
            "Registration Date",
            "Status",
            "Current Plan",
            "Assigned Trainer",
        ])

        for m in members:
            current_plan = "None"
            for sub in m.subscriptions or []:
                if sub.status in ("active", "expiring_soon"):
                    current_plan = sub.plan.name if sub.plan else "Active Plan"
                    break
            trainer_name = m.trainer.user.full_name if m.trainer and m.trainer.user else "Unassigned"

            writer.writerow([
                m.member_code,
                m.full_name,
                m.email,
                m.phone,
                m.gender or "N/A",
                m.registration_date.isoformat(),
                m.status,
                current_plan,
                trainer_name,
            ])

        return output.getvalue()

    @classmethod
    async def import_members_csv(
        cls,
        db: AsyncSession,
        csv_content: str,
        current_user: User,
    ) -> MemberImportSummary:
        """Import members from CSV with validation and duplicate handling."""
        summary = MemberImportSummary(total_processed=0, imported_count=0, duplicates_skipped=0, errors=[])
        reader = csv.DictReader(io.StringIO(csv_content))

        for row_idx, row in enumerate(reader, start=2):
            summary.total_processed += 1
            full_name = row.get("Full Name") or row.get("name")
            email = row.get("Email") or row.get("email")
            phone = row.get("Phone") or row.get("phone")

            if not full_name or not email or not phone:
                summary.errors.append(f"Row {row_idx}: Missing required name, email, or phone.")
                continue

            # Check duplicate email or phone
            stmt = select(Member).where(or_(Member.email == email, Member.phone == phone))
            existing = (await db.execute(stmt)).scalar_one_or_none()
            if existing:
                summary.duplicates_skipped += 1
                continue

            try:
                code = await cls.generate_member_code(db)
                member = Member(
                    member_code=code,
                    full_name=full_name.strip(),
                    email=email.strip().lower(),
                    phone=phone.strip(),
                    gender=row.get("Gender") or row.get("gender"),
                    registration_date=date.today(),
                    status="active",
                    is_archived=False,
                    created_by=current_user.id,
                )
                db.add(member)
                await db.flush()
                summary.imported_count += 1
            except Exception as e:
                summary.errors.append(f"Row {row_idx}: Error creating member ({str(e)}).")

        await db.commit()
        return summary
