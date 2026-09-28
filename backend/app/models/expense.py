from sqlalchemy import Column, String, Boolean, ForeignKey, Text, BigInteger, Date
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class ExpenseCategory(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "expense_categories"

    name = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    # Relationships
    expenses = relationship("Expense", back_populates="category", lazy="noload")


class Expense(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "expenses"

    category_id = Column(UUID(as_uuid=True), ForeignKey("expense_categories.id", ondelete="RESTRICT"), nullable=False, index=True)
    description = Column(Text, nullable=False)
    amount_paise = Column(BigInteger, nullable=False)
    expense_date = Column(Date, nullable=False, index=True)
    payment_method = Column(String(30), nullable=True)
    vendor = Column(String(255), nullable=True)
    receipt_url = Column(String(500), nullable=True)
    is_archived = Column(Boolean, default=False, nullable=False)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    category = relationship("ExpenseCategory", back_populates="expenses", lazy="joined")
