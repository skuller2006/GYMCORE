from pydantic import BaseModel, Field
from typing import Optional, List
from uuid import UUID
from datetime import date, datetime


# ─── Payment Schemas ───

class PaymentCreate(BaseModel):
    member_id: UUID
    subscription_id: Optional[UUID] = None
    invoice_id: Optional[UUID] = None
    amount_paise: int = Field(..., gt=0, description="Payment amount in integer paise")
    payment_method: str = Field(..., pattern="^(cash|upi|card|bank_transfer|online)$")
    transaction_reference: Optional[str] = None
    payment_date: Optional[date] = None
    notes: Optional[str] = None


class PaymentAdjustmentCreate(BaseModel):
    adjustment_type: str = Field(..., pattern="^(refund|correction)$")
    amount_paise: int = Field(..., gt=0)
    reason: str = Field(..., min_length=3)


class PaymentAdjustmentOut(BaseModel):
    id: UUID
    payment_id: UUID
    adjustment_type: str
    amount_paise: int
    reason: str
    created_at: datetime

    model_config = {"from_attributes": True}


class PaymentOut(BaseModel):
    id: UUID
    member_id: UUID
    subscription_id: Optional[UUID] = None
    invoice_id: Optional[UUID] = None
    amount_paise: int
    currency: str
    payment_method: str
    transaction_reference: Optional[str] = None
    payment_date: date
    status: str
    notes: Optional[str] = None
    created_at: datetime
    member_name: Optional[str] = None
    member_code: Optional[str] = None
    adjustments: Optional[List[PaymentAdjustmentOut]] = None

    model_config = {"from_attributes": True}


# ─── Invoice Schemas ───

class InvoiceItemOut(BaseModel):
    id: UUID
    description: str
    quantity: int
    unit_price_paise: int
    total_paise: int

    model_config = {"from_attributes": True}


class InvoiceOut(BaseModel):
    id: UUID
    invoice_number: str
    member_id: UUID
    subscription_id: Optional[UUID] = None
    invoice_date: date
    due_date: Optional[date] = None
    subtotal_paise: int
    discount_paise: int
    tax_paise: int
    total_paise: int
    amount_paid_paise: int
    status: str
    notes: Optional[str] = None
    created_at: datetime
    member_name: Optional[str] = None
    member_code: Optional[str] = None
    member_phone: Optional[str] = None
    member_email: Optional[str] = None
    member_address: Optional[str] = None
    items: List[InvoiceItemOut] = []

    model_config = {"from_attributes": True}
