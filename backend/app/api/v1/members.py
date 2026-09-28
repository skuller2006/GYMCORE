from fastapi import APIRouter, Depends, Query, UploadFile, File, Response, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from uuid import UUID

from app.core.database import get_db
from app.core.dependencies import (
    CurrentUser,
    RequireAdminOrStaff,
    RequireAdmin,
)
from app.services.member import MemberService
from app.schemas.member import (
    MemberCreate,
    MemberUpdate,
    MemberOut,
    MemberListOut,
    MemberImportSummary,
    MemberTimelineEvent,
)

router = APIRouter(prefix="/members", tags=["Member Management"])


@router.post("", response_model=MemberOut, dependencies=[RequireAdminOrStaff])
async def create_member(
    data: MemberCreate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Register a new member with duplicate detection and sequential member code."""
    member = await MemberService.create_member(db, data, current_user)
    return MemberService.map_member_out(member)


@router.get("", response_model=MemberListOut, dependencies=[RequireAdminOrStaff])
async def list_members(
    search: Optional[str] = Query(None, description="Search by name, ID, phone, or email"),
    status: Optional[str] = Query("all", description="Status filter: active, expiring_soon, expired, frozen, archived"),
    trainer_id: Optional[UUID] = Query(None, description="Filter by assigned trainer"),
    include_archived: bool = Query(False, description="Include soft-deleted records"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Search and paginate gym members with filters."""
    members, total = await MemberService.list_members(
        db,
        search=search,
        status_filter=status,
        trainer_id=trainer_id,
        include_archived=include_archived,
        page=page,
        page_size=page_size,
    )
    total_pages = (total + page_size - 1) // page_size if total > 0 else 1

    return MemberListOut(
        items=[MemberService.map_member_out(m) for m in members],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/export/csv", dependencies=[RequireAdminOrStaff])
async def export_members_csv(db: AsyncSession = Depends(get_db)):
    """Export member directory to CSV."""
    csv_data = await MemberService.export_members_csv(db)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=gymcore_members.csv"},
    )


@router.post("/import/csv", response_model=MemberImportSummary, dependencies=[RequireAdminOrStaff])
async def import_members_csv(
    file: UploadFile = File(...),
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
):
    """Import members from CSV file with duplicate prevention."""
    content = await file.read()
    csv_text = content.decode("utf-8-sig")
    return await MemberService.import_members_csv(db, csv_text, current_user)


@router.get("/me", response_model=MemberOut)
async def get_my_member_profile(
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve the member profile for the currently logged-in user."""
    from sqlalchemy import select, or_
    from sqlalchemy.orm import joinedload
    from app.models.member import Member
    from app.models.membership import Subscription
    from app.models.trainer import Trainer

    stmt = (
        select(Member)
        .options(
            joinedload(Member.subscriptions).joinedload(Subscription.plan),
            joinedload(Member.trainer).joinedload(Trainer.user),
        )
        .where(
            or_(Member.user_id == current_user.id, Member.email == current_user.email)
        )
    )
    res = await db.execute(stmt)
    member = res.unique().scalar_one_or_none()
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No member profile linked to this account",
        )
    return MemberService.map_member_out(member)


@router.patch("/me", response_model=MemberOut)
async def update_my_member_profile(
    data: MemberUpdate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Update contact information and fitness goals for currently logged-in member."""
    from sqlalchemy import select, or_
    from app.models.member import Member

    stmt = select(Member).where(
        or_(Member.user_id == current_user.id, Member.email == current_user.email)
    )
    res = await db.execute(stmt)
    member = res.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=404, detail="Member profile not found")

    if data.full_name is not None:
        member.full_name = data.full_name
    if data.phone is not None:
        member.phone = data.phone
    if data.address is not None:
        member.address = data.address
    if data.emergency_contact_name is not None:
        member.emergency_contact_name = data.emergency_contact_name
    if data.emergency_contact_phone is not None:
        member.emergency_contact_phone = data.emergency_contact_phone
    if data.fitness_goals is not None:
        member.fitness_goals = data.fitness_goals

    db.add(member)
    await db.commit()
    return await get_my_member_profile(current_user, db)


@router.get("/{member_id}", response_model=MemberOut)
async def get_member(
    member_id: UUID,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve full member profile. Members can only view their own profile."""
    # Check authorization if role is member
    if "member" in current_user.role_names and not any(r in current_user.role_names for r in ("admin", "receptionist", "trainer")):
        if current_user.id != member_id: # Member model linked to User
            # Check if this member record belongs to current_user
            member = await MemberService.get_member_by_id(db, member_id)
            if member.user_id != current_user.id:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    else:
        member = await MemberService.get_member_by_id(db, member_id)

    return MemberService.map_member_out(member)


@router.patch("/{member_id}", response_model=MemberOut, dependencies=[RequireAdminOrStaff])
async def update_member(
    member_id: UUID,
    data: MemberUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update member profile details."""
    member = await MemberService.update_member(db, member_id, data)
    return MemberService.map_member_out(member)


@router.delete("/{member_id}", dependencies=[RequireAdminOrStaff])
async def archive_member(
    member_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Soft-archive member while keeping all financial and subscription history intact."""
    return await MemberService.archive_member(db, member_id)


@router.get("/{member_id}/timeline", response_model=list[MemberTimelineEvent])
async def get_member_timeline(
    member_id: UUID,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve CRM activity timeline events for this member."""
    return await MemberService.get_member_timeline(db, member_id)
