from typing import Optional, List, Tuple
from uuid import UUID
from datetime import date
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_
from sqlalchemy.orm import joinedload
from fastapi import HTTPException, status

from app.models.expense import Expense, ExpenseCategory
from app.schemas.expense import (
    ExpenseCreate,
    ExpenseUpdate,
    ExpenseCategoryCreate,
    ExpenseSummaryOut,
    ExpenseCategorySummaryItem,
)


class ExpenseService:
    @staticmethod
    async def list_categories(db: AsyncSession) -> List[ExpenseCategory]:
        stmt = select(ExpenseCategory).where(ExpenseCategory.is_active == True).order_by(ExpenseCategory.name)
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    async def create_category(db: AsyncSession, data: ExpenseCategoryCreate) -> ExpenseCategory:
        # Check duplicate
        stmt = select(ExpenseCategory).where(func.lower(ExpenseCategory.name) == data.name.lower().strip())
        existing = (await db.execute(stmt)).scalar_one_or_none()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Expense category '{data.name}' already exists",
            )
        category = ExpenseCategory(
            name=data.name.strip(),
            description=data.description,
            is_active=data.is_active,
        )
        db.add(category)
        await db.commit()
        await db.refresh(category)
        return category

    @staticmethod
    async def list_expenses(
        db: AsyncSession,
        skip: int = 0,
        limit: int = 50,
        category_id: Optional[UUID] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        search: Optional[str] = None,
        include_archived: bool = False,
    ) -> Tuple[List[Expense], int]:
        filters = []
        if not include_archived:
            filters.append(Expense.is_archived == False)
        if category_id:
            filters.append(Expense.category_id == category_id)
        if start_date:
            filters.append(Expense.expense_date >= start_date)
        if end_date:
            filters.append(Expense.expense_date <= end_date)
        if search:
            pattern = f"%{search.strip()}%"
            filters.append(
                or_(
                    Expense.description.ilike(pattern),
                    Expense.vendor.ilike(pattern),
                )
            )

        # Count total
        count_stmt = select(func.count(Expense.id))
        if filters:
            count_stmt = count_stmt.where(and_(*filters))
        total_count = (await db.execute(count_stmt)).scalar() or 0

        # Query items
        stmt = (
            select(Expense)
            .options(joinedload(Expense.category))
            .order_by(Expense.expense_date.desc(), Expense.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        if filters:
            stmt = stmt.where(and_(*filters))

        result = await db.execute(stmt)
        return list(result.scalars().all()), total_count

    @staticmethod
    async def get_expense(db: AsyncSession, expense_id: UUID) -> Expense:
        stmt = select(Expense).options(joinedload(Expense.category)).where(Expense.id == expense_id)
        expense = (await db.execute(stmt)).scalar_one_or_none()
        if not expense:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Expense record not found",
            )
        return expense

    @staticmethod
    async def create_expense(
        db: AsyncSession,
        data: ExpenseCreate,
        user_id: Optional[UUID] = None,
    ) -> Expense:
        # Validate category
        cat_stmt = select(ExpenseCategory).where(
            ExpenseCategory.id == data.category_id,
            ExpenseCategory.is_active == True,
        )
        cat = (await db.execute(cat_stmt)).scalar_one_or_none()
        if not cat:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invalid or inactive expense category selected",
            )

        expense = Expense(
            category_id=data.category_id,
            description=data.description.strip(),
            amount_paise=data.amount_paise,
            expense_date=data.expense_date,
            payment_method=data.payment_method,
            vendor=data.vendor.strip() if data.vendor else None,
            receipt_url=data.receipt_url,
            is_archived=False,
            created_by=user_id,
        )
        db.add(expense)
        await db.commit()
        await db.refresh(expense)

        # Reload with category joined
        return await ExpenseService.get_expense(db, expense.id)

    @staticmethod
    async def update_expense(
        db: AsyncSession,
        expense_id: UUID,
        data: ExpenseUpdate,
    ) -> Expense:
        expense = await ExpenseService.get_expense(db, expense_id)
        if data.category_id is not None:
            cat = (await db.execute(
                select(ExpenseCategory).where(
                    ExpenseCategory.id == data.category_id,
                    ExpenseCategory.is_active == True,
                )
            )).scalar_one_or_none()
            if not cat:
                raise HTTPException(status_code=404, detail="Invalid expense category")
            expense.category_id = data.category_id

        if data.description is not None:
            expense.description = data.description.strip()
        if data.amount_paise is not None:
            expense.amount_paise = data.amount_paise
        if data.expense_date is not None:
            expense.expense_date = data.expense_date
        if data.payment_method is not None:
            expense.payment_method = data.payment_method
        if data.vendor is not None:
            expense.vendor = data.vendor.strip() if data.vendor else None
        if data.receipt_url is not None:
            expense.receipt_url = data.receipt_url

        db.add(expense)
        await db.commit()
        await db.refresh(expense)
        return await ExpenseService.get_expense(db, expense.id)

    @staticmethod
    async def archive_expense(db: AsyncSession, expense_id: UUID) -> Expense:
        expense = await ExpenseService.get_expense(db, expense_id)
        expense.is_archived = True
        db.add(expense)
        await db.commit()
        await db.refresh(expense)
        return expense

    @staticmethod
    async def get_expense_summary(
        db: AsyncSession,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> ExpenseSummaryOut:
        filters = [Expense.is_archived == False]
        if start_date:
            filters.append(Expense.expense_date >= start_date)
        if end_date:
            filters.append(Expense.expense_date <= end_date)

        # Aggregate total
        total_stmt = (
            select(
                func.coalesce(func.sum(Expense.amount_paise), 0).label("total_amount"),
                func.count(Expense.id).label("total_count"),
            )
            .where(and_(*filters))
        )
        total_res = (await db.execute(total_stmt)).first()
        total_amount = total_res.total_amount if total_res else 0
        total_count = total_res.total_count if total_res else 0

        # Aggregate by category
        by_cat_stmt = (
            select(
                Expense.category_id,
                ExpenseCategory.name.label("category_name"),
                func.coalesce(func.sum(Expense.amount_paise), 0).label("cat_total"),
                func.count(Expense.id).label("cat_count"),
            )
            .join(ExpenseCategory, Expense.category_id == ExpenseCategory.id)
            .where(and_(*filters))
            .group_by(Expense.category_id, ExpenseCategory.name)
            .order_by(func.sum(Expense.amount_paise).desc())
        )
        cat_rows = (await db.execute(by_cat_stmt)).all()

        by_cat_items = [
            ExpenseCategorySummaryItem(
                category_id=row.category_id,
                category_name=row.category_name,
                total_amount_paise=row.cat_total,
                count=row.cat_count,
            )
            for row in cat_rows
        ]

        return ExpenseSummaryOut(
            total_amount_paise=total_amount,
            total_count=total_count,
            by_category=by_cat_items,
        )
