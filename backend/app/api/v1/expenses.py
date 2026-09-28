from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from uuid import UUID
from datetime import date

from app.core.database import get_db
from app.core.dependencies import CurrentUser, RequireStaff, RequireAdmin
from app.schemas.expense import (
    ExpenseOut,
    ExpenseCreate,
    ExpenseUpdate,
    ExpenseCategoryOut,
    ExpenseCategoryCreate,
    ExpenseSummaryOut,
)
from app.services.expense import ExpenseService

router = APIRouter(prefix="/expenses", tags=["Operating Expenses"])


@router.get("/categories", response_model=List[ExpenseCategoryOut])
async def get_categories(
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = None,
):
    """Retrieve all active operational expense categories."""
    return await ExpenseService.list_categories(db)


@router.post("/categories", response_model=ExpenseCategoryOut, dependencies=[RequireAdmin])
async def create_category(
    data: ExpenseCategoryCreate,
    db: AsyncSession = Depends(get_db),
):
    """Admin-only: create a new operational expense category."""
    return await ExpenseService.create_category(db, data)


@router.get("/summary", response_model=ExpenseSummaryOut, dependencies=[RequireStaff])
async def get_expenses_summary(
    start_date: Optional[date] = Query(None, description="Start date filter"),
    end_date: Optional[date] = Query(None, description="End date filter"),
    db: AsyncSession = Depends(get_db),
):
    """Get aggregated expense summary and totals grouped by category."""
    return await ExpenseService.get_expense_summary(db, start_date=start_date, end_date=end_date)


@router.get("", response_model=List[ExpenseOut], dependencies=[RequireStaff])
async def list_expenses(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    category_id: Optional[UUID] = Query(None),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    search: Optional[str] = Query(None),
    include_archived: bool = Query(False),
    db: AsyncSession = Depends(get_db),
):
    """List operational expenses with category filtering and date ranges."""
    expenses, _ = await ExpenseService.list_expenses(
        db=db,
        skip=skip,
        limit=limit,
        category_id=category_id,
        start_date=start_date,
        end_date=end_date,
        search=search,
        include_archived=include_archived,
    )
    return expenses


@router.post("", response_model=ExpenseOut, status_code=status.HTTP_201_CREATED, dependencies=[RequireStaff])
async def create_expense(
    data: ExpenseCreate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Record a new gym operational expense (rent, utilities, salaries, supplies)."""
    return await ExpenseService.create_expense(db, data, user_id=current_user.id)


@router.get("/{expense_id}", response_model=ExpenseOut, dependencies=[RequireStaff])
async def get_expense(
    expense_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get detailed information for a single expense entry."""
    return await ExpenseService.get_expense(db, expense_id)


@router.patch("/{expense_id}", response_model=ExpenseOut, dependencies=[RequireStaff])
async def update_expense(
    expense_id: UUID,
    data: ExpenseUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update details of an existing expense entry."""
    return await ExpenseService.update_expense(db, expense_id, data)


@router.delete("/{expense_id}", response_model=ExpenseOut, dependencies=[RequireAdmin])
async def archive_expense(
    expense_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Admin-only: Soft-archive an expense record."""
    return await ExpenseService.archive_expense(db, expense_id)
