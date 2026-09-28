from sqlalchemy import Column, String, Boolean, ForeignKey, Text, BigInteger, Date, Integer
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Payment(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "payments"

    member_id = Column(UUID(as_uuid=True), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True)
    subscription_id = Column(UUID(as_uuid=True), ForeignKey("subscriptions.id", ondelete="SET NULL"), nullable=True, index=True)
    invoice_id = Column(UUID(as_uuid=True), ForeignKey("invoices.id", ondelete="SET NULL"), nullable=True)

    amount_paise = Column(BigInteger, nullable=False)
    currency = Column(String(3), default="INR", nullable=False)
    # Payment method: cash, upi, card, bank_transfer, online
    payment_method = Column(String(30), nullable=False)
    transaction_reference = Column(String(255), nullable=True, unique=True)
    payment_date = Column(Date, nullable=False)

    # Status: pending, completed, failed, refunded
    status = Column(String(20), default="completed", nullable=False, index=True)

    # Gateway fields (optional - for online payments)
    gateway_payment_id = Column(String(255), nullable=True, unique=True)
    gateway_order_id = Column(String(255), nullable=True)

    notes = Column(Text, nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    member = relationship("Member", back_populates="payments", lazy="joined")
    subscription = relationship("Subscription", back_populates="payments", lazy="joined")
    invoice = relationship("Invoice", foreign_keys=[invoice_id], lazy="joined")
    adjustments = relationship("PaymentAdjustment", back_populates="payment", lazy="noload")


class PaymentAdjustment(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "payment_adjustments"

    payment_id = Column(UUID(as_uuid=True), ForeignKey("payments.id", ondelete="CASCADE"), nullable=False, index=True)
    # Type: refund, correction
    adjustment_type = Column(String(30), nullable=False)
    amount_paise = Column(BigInteger, nullable=False)
    reason = Column(Text, nullable=False)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    payment = relationship("Payment", back_populates="adjustments")


class Invoice(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "invoices"

    invoice_number = Column(String(50), unique=True, nullable=False, index=True)
    member_id = Column(UUID(as_uuid=True), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True)
    subscription_id = Column(UUID(as_uuid=True), ForeignKey("subscriptions.id", ondelete="SET NULL"), nullable=True)

    invoice_date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=True)

    # Amounts in paise
    subtotal_paise = Column(BigInteger, nullable=False)
    discount_paise = Column(BigInteger, default=0, nullable=False)
    tax_paise = Column(BigInteger, default=0, nullable=False)
    total_paise = Column(BigInteger, nullable=False)
    amount_paid_paise = Column(BigInteger, default=0, nullable=False)

    # Status: draft, issued, paid, partially_paid, overdue, cancelled
    status = Column(String(20), default="issued", nullable=False, index=True)

    notes = Column(Text, nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    member = relationship("Member", back_populates="invoices", lazy="joined")
    subscription = relationship("Subscription", back_populates="invoices", foreign_keys=[subscription_id], lazy="joined")
    items = relationship("InvoiceItem", back_populates="invoice", lazy="selectin", cascade="all, delete-orphan")


class InvoiceItem(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "invoice_items"

    invoice_id = Column(UUID(as_uuid=True), ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False, index=True)
    description = Column(String(500), nullable=False)
    quantity = Column(Integer, default=1, nullable=False)
    unit_price_paise = Column(BigInteger, nullable=False)
    total_paise = Column(BigInteger, nullable=False)

    # Relationships
    invoice = relationship("Invoice", back_populates="items")
