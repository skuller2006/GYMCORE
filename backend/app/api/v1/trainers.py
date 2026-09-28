from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel

from app.core.database import get_db
from app.models.trainer import Trainer
from app.models.user import User, Role, UserRole
from app.models.member import Member

router = APIRouter(prefix="/trainers", tags=["Trainers"])


class TrainerItemOut(BaseModel):
    id: UUID
    name: str
    email: str
    phone: Optional[str] = None
    spec: str
    clients: int = 0

    model_config = {"from_attributes": True}


@router.get("", response_model=List[TrainerItemOut])
async def list_trainers(db: AsyncSession = Depends(get_db)):
    """List real registered fitness trainers and their client workload."""
    stmt = (
        select(User)
        .join(UserRole, UserRole.user_id == User.id)
        .join(Role, Role.id == UserRole.role_id)
        .where(Role.name == "trainer")
    )
    res = await db.execute(stmt)
    trainer_users = res.scalars().all()

    items: List[TrainerItemOut] = []
    for u in trainer_users:
        tr_stmt = select(Trainer).where(Trainer.user_id == u.id)
        tr = (await db.execute(tr_stmt)).scalar_one_or_none()

        spec = tr.specialization if tr and tr.specialization else "Strength & Machine Conditioning"

        if tr:
            cnt_stmt = select(func.count(Member.id)).where(
                Member.assigned_trainer_id == tr.id, Member.is_archived == False
            )
            cnt = (await db.execute(cnt_stmt)).scalar() or 0
        else:
            cnt = 0

        items.append(
            TrainerItemOut(
                id=tr.id if tr else u.id,
                name=u.full_name,
                email=u.email,
                phone=u.phone or "",
                spec=spec,
                clients=cnt,
            )
        )
    return items
