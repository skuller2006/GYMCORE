from pydantic import BaseModel, Field
from typing import Optional, List
from uuid import UUID
from datetime import date, datetime


class ExpenseCategoryBase(BaseModel):
    name: str = Field(..., max_length=100)
    description: Optional[str] = Field(None, max_length=255)
    is_active: bool = True


class ExpenseCategoryCreate(ExpenseCategoryBase):
    pass


class ExpenseCategoryOut(ExpenseCategoryBase):
    id: UUID
    created_at: datetime

    model_config = {"from_attributes": True}


class ExpenseBase(BaseModel):
    category_id: UUID
    description: str = Field(..., min_length=2)
    amount_paise: int = Field(..., gt=0, description="Amount in integer paise (1 INR = 100 paise)")
    expense_date: date
    payment_method: Optional[str] = Field("cash", pattern="^(cash|upi|card|bank_transfer|cheque|other)$")
    vendor: Optional[str] = Field(None, max_length=255)
    receipt_url: Optional[str] = Field(None, max_length=500)


class ExpenseCreate(ExpenseBase):
    pass


class ExpenseUpdate(BaseModel):
    category_id: Optional[UUID] = None
    description: Optional[str] = Field(None, min_length=2)
    amount_paise: Optional[int] = Field(None, gt=0)
    expense_date: Optional[date] = None
    payment_method: Optional[str] = Field(None, pattern="^(cash|upi|card|bank_transfer|cheque|other)$")
    vendor: Optional[str] = Field(None, max_length=255)
    receipt_url: Optional[str] = Field(None, max_length=500)


class ExpenseOut(BaseModel):
    id: UUID
    category_id: UUID
    description: str
    amount_paise: int
    expense_date: date
    payment_method: Optional[str] = None
    vendor: Optional[str] = None
    receipt_url: Optional[str] = None
    is_archived: bool
    created_by: Optional[UUID] = None
    created_at: datetime
    category: Optional[ExpenseCategoryOut] = None

    model_config = {"from_attributes": True}


class ExpenseCategorySummaryItem(BaseModel):
    category_id: UUID
    category_name: str
    total_amount_paise: int
    count: int


class ExpenseSummaryOut(BaseModel):
    total_amount_paise: int
    total_count: int
    by_category: List[ExpenseCategorySummaryItem]
