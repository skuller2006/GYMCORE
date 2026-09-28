# Import all models so Alembic and SQLAlchemy can discover them
from app.models.user import User, Role, UserRole
from app.models.trainer import Trainer
from app.models.member import Member
from app.models.membership import MembershipPlan, Subscription, SubscriptionHistory, MembershipFreeze
from app.models.payment import Payment, PaymentAdjustment, Invoice, InvoiceItem
from app.models.workout import (
    Exercise, WorkoutPlan, WorkoutPlanDay, WorkoutPlanExercise,
    WorkoutLog, WorkoutLogSet,
)
from app.models.expense import ExpenseCategory, Expense
from app.models.notification import Notification, NotificationPreference, NotificationDeliveryLog
from app.models.settings import GymSettings, AuditLog

__all__ = [
    "User", "Role", "UserRole",
    "Trainer",
    "Member",
    "MembershipPlan", "Subscription", "SubscriptionHistory", "MembershipFreeze",
    "Payment", "PaymentAdjustment", "Invoice", "InvoiceItem",
    "Exercise", "WorkoutPlan", "WorkoutPlanDay", "WorkoutPlanExercise",
    "WorkoutLog", "WorkoutLogSet",
    "ExpenseCategory", "Expense",
    "Notification", "NotificationPreference", "NotificationDeliveryLog",
    "GymSettings", "AuditLog",
]
