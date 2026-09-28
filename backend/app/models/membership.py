from sqlalchemy import Column, String, Boolean, Date, ForeignKey, Text, BigInteger, Integer
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class MembershipPlan(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "membership_plans"

    name = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=True)
    duration_days = Column(Integer, nullable=False)  # Duration in days
    base_price_paise = Column(BigInteger, nullable=False)  # Price in paise (1 INR = 100 paise)
    joining_fee_paise = Column(BigInteger, default=0, nullable=False)
    benefits = Column(JSONB, nullable=True)  # JSON array of benefit strings
    is_active = Column(Boolean, default=True, nullable=False, index=True)

    # Relationships
    subscriptions = relationship("Subscription", back_populates="plan", lazy="noload")


class Subscription(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "subscriptions"

    member_id = Column(UUID(as_uuid=True), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True)
    plan_id = Column(UUID(as_uuid=True), ForeignKey("membership_plans.id", ondelete="RESTRICT"), nullable=False)

    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)

    # Pricing (all in paise)
    original_price_paise = Column(BigInteger, nullable=False)
    discount_amount_paise = Column(BigInteger, default=0, nullable=False)
    final_price_paise = Column(BigInteger, nullable=False)
    amount_paid_paise = Column(BigInteger, default=0, nullable=False)
    outstanding_balance_paise = Column(BigInteger, default=0, nullable=False)

    # Status: active, expiring_soon, expired, frozen, cancelled
    status = Column(String(30), default="active", nullable=False, index=True)

    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    member = relationship("Member", back_populates="subscriptions", lazy="joined")
    plan = relationship("MembershipPlan", back_populates="subscriptions", lazy="joined")
    history = relationship("SubscriptionHistory", back_populates="subscription", lazy="noload",
                          order_by="SubscriptionHistory.created_at.desc()")
    freezes = relationship("MembershipFreeze", back_populates="subscription", lazy="noload")
    payments = relationship("Payment", back_populates="subscription", lazy="noload")
    invoices = relationship("Invoice", back_populates="subscription", lazy="noload")


class SubscriptionHistory(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "subscription_history"

    subscription_id = Column(UUID(as_uuid=True), ForeignKey("subscriptions.id", ondelete="CASCADE"), nullable=False, index=True)
    # Action: created, renewed, frozen, unfrozen, cancelled, extended, upgraded, downgraded
    action = Column(String(50), nullable=False)
    details = Column(JSONB, nullable=True)
    performed_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    subscription = relationship("Subscription", back_populates="history")


class MembershipFreeze(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "membership_freezes"

    subscription_id = Column(UUID(as_uuid=True), ForeignKey("subscriptions.id", ondelete="CASCADE"), nullable=False, index=True)
    freeze_start_date = Column(Date, nullable=False)
    freeze_end_date = Column(Date, nullable=True)
    reason = Column(Text, nullable=True)
    days_frozen = Column(Integer, default=0, nullable=False)
    extended_end_date = Column(Date, nullable=True)  # New end date after unfreeze
    # Status: active, completed, cancelled
    status = Column(String(20), default="active", nullable=False)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    subscription = relationship("Subscription", back_populates="freezes")
