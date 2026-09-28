from typing import List
from datetime import date, timedelta
from dateutil.relativedelta import relativedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_
from sqlalchemy.orm import joinedload

from app.models.member import Member
from app.models.membership import Subscription, MembershipPlan
from app.models.payment import Payment
from app.models.expense import Expense
from app.schemas.analytics import (
    DashboardKPIs,
    RevenueTrendItem,
    PlanDistributionItem,
    RecentSubscriptionItem,
    ExpiringSoonItem,
    DashboardOverviewOut,
)


class AnalyticsService:
    @staticmethod
    async def get_dashboard_overview(db: AsyncSession) -> DashboardOverviewOut:
        today = date.today()
        first_day_of_month = today.replace(day=1)

        # 1. Total Members
        total_members_stmt = select(func.count(Member.id)).where(Member.is_archived == False)
        total_members = (await db.execute(total_members_stmt)).scalar() or 0

        # 2. Active Subscriptions
        active_subs_stmt = select(func.count(Subscription.id)).where(
            Subscription.status.in_(["active", "expiring_soon"]),
            Subscription.end_date >= today,
        )
        active_memberships = (await db.execute(active_subs_stmt)).scalar() or 0

        # 3. Expiring Soon (within 7 days)
        seven_days_later = today + timedelta(days=7)
        expiring_stmt = select(func.count(Subscription.id)).where(
            Subscription.status.in_(["active", "expiring_soon"]),
            Subscription.end_date >= today,
            Subscription.end_date <= seven_days_later,
        )
        expiring_soon_count = (await db.execute(expiring_stmt)).scalar() or 0

        # 4. Expired Subscriptions
        expired_stmt = select(func.count(Subscription.id)).where(
            or_(
                Subscription.status == "expired",
                and_(
                    Subscription.status.in_(["active", "expiring_soon"]),
                    Subscription.end_date < today,
                ),
            )
        )
        expired_memberships = (await db.execute(expired_stmt)).scalar() or 0

        # 5. Revenue Total & Current Month
        rev_total_stmt = select(func.coalesce(func.sum(Payment.amount_paise), 0)).where(
            Payment.status == "completed"
        )
        revenue_collected_paise = (await db.execute(rev_total_stmt)).scalar() or 0

        rev_month_stmt = select(func.coalesce(func.sum(Payment.amount_paise), 0)).where(
            Payment.status == "completed",
            Payment.payment_date >= first_day_of_month,
        )
        revenue_month_paise = (await db.execute(rev_month_stmt)).scalar() or 0

        # 6. Outstanding Receivables
        outstanding_stmt = select(func.coalesce(func.sum(Subscription.outstanding_balance_paise), 0)).where(
            Subscription.status.in_(["active", "expiring_soon"]),
            Subscription.outstanding_balance_paise > 0,
        )
        outstanding_balance_paise = (await db.execute(outstanding_stmt)).scalar() or 0

        # 7. Operating Expenses Total & Current Month
        exp_total_stmt = select(func.coalesce(func.sum(Expense.amount_paise), 0)).where(
            Expense.is_archived == False
        )
        total_expenses_paise = (await db.execute(exp_total_stmt)).scalar() or 0

        exp_month_stmt = select(func.coalesce(func.sum(Expense.amount_paise), 0)).where(
            Expense.is_archived == False,
            Expense.expense_date >= first_day_of_month,
        )
        expenses_month_paise = (await db.execute(exp_month_stmt)).scalar() or 0

        # Operating Surplus = Revenue - Expenses
        operating_surplus_paise = revenue_collected_paise - total_expenses_paise

        kpis = DashboardKPIs(
            total_members=total_members,
            active_memberships=active_memberships,
            expiring_soon_count=expiring_soon_count,
            expired_memberships=expired_memberships,
            revenue_collected_paise=revenue_collected_paise,
            revenue_month_paise=revenue_month_paise,
            outstanding_balance_paise=outstanding_balance_paise,
            total_expenses_paise=total_expenses_paise,
            expenses_month_paise=expenses_month_paise,
            operating_surplus_paise=operating_surplus_paise,
        )

        # 8. Revenue & Expense Trends (Last 6 months)
        revenue_trends: List[RevenueTrendItem] = []
        for i in range(5, -1, -1):
            m_start = (today.replace(day=1) - relativedelta(months=i))
            # Calculate last day of this month
            next_m = m_start + relativedelta(months=1)
            m_end = next_m - timedelta(days=1)
            month_label = m_start.strftime("%b %Y")
            month_key = m_start.strftime("%Y-%m")

            m_rev_stmt = select(func.coalesce(func.sum(Payment.amount_paise), 0)).where(
                Payment.status == "completed",
                Payment.payment_date >= m_start,
                Payment.payment_date <= m_end,
            )
            m_rev = (await db.execute(m_rev_stmt)).scalar() or 0

            m_exp_stmt = select(func.coalesce(func.sum(Expense.amount_paise), 0)).where(
                Expense.is_archived == False,
                Expense.expense_date >= m_start,
                Expense.expense_date <= m_end,
            )
            m_exp = (await db.execute(m_exp_stmt)).scalar() or 0

            revenue_trends.append(
                RevenueTrendItem(
                    month=month_label,
                    month_key=month_key,
                    revenue_paise=m_rev,
                    expenses_paise=m_exp,
                    surplus_paise=m_rev - m_exp,
                )
            )

        # 9. Membership Plan Distribution
        plan_dist_stmt = (
            select(
                MembershipPlan.id,
                MembershipPlan.name,
                func.count(Subscription.id).label("sub_count"),
            )
            .outerjoin(
                Subscription,
                and_(
                    Subscription.plan_id == MembershipPlan.id,
                    Subscription.status.in_(["active", "expiring_soon"]),
                ),
            )
            .where(MembershipPlan.is_active == True)
            .group_by(MembershipPlan.id, MembershipPlan.name)
            .order_by(func.count(Subscription.id).desc())
        )
        plan_rows = (await db.execute(plan_dist_stmt)).all()
        total_subs_in_dist = sum(r.sub_count for r in plan_rows)

        plan_distribution = [
            PlanDistributionItem(
                plan_id=row.id,
                plan_name=row.name,
                member_count=row.sub_count,
                percentage=round((row.sub_count / total_subs_in_dist * 100), 1) if total_subs_in_dist > 0 else 0.0,
            )
            for row in plan_rows
        ]

        # 10. Recent Subscriptions (Latest 5)
        recent_subs_stmt = (
            select(Subscription)
            .options(joinedload(Subscription.member), joinedload(Subscription.plan))
            .order_by(Subscription.created_at.desc())
            .limit(5)
        )
        recent_subs = (await db.execute(recent_subs_stmt)).scalars().all()
        recent_subscriptions = [
            RecentSubscriptionItem(
                id=sub.id,
                member_name=sub.member.full_name if sub.member else "Unknown Member",
                member_code=sub.member.member_code if sub.member else "",
                plan_name=sub.plan.name if sub.plan else "Custom Plan",
                start_date=sub.start_date,
                amount_paise=sub.final_price_paise,
                status=sub.status,
            )
            for sub in recent_subs
        ]

        # 11. Expiring Soon Attention Queue (Next 7 days, up to 5)
        expiring_soon_stmt = (
            select(Subscription)
            .options(joinedload(Subscription.member), joinedload(Subscription.plan))
            .where(
                Subscription.status.in_(["active", "expiring_soon"]),
                Subscription.end_date >= today,
                Subscription.end_date <= seven_days_later,
            )
            .order_by(Subscription.end_date.asc())
            .limit(5)
        )
        exp_subs = (await db.execute(expiring_soon_stmt)).scalars().all()
        expiring_soon = [
            ExpiringSoonItem(
                subscription_id=sub.id,
                member_id=sub.member_id,
                member_name=sub.member.full_name if sub.member else "Unknown Member",
                member_code=sub.member.member_code if sub.member else "",
                member_phone=sub.member.phone if sub.member else None,
                plan_name=sub.plan.name if sub.plan else "Custom Plan",
                end_date=sub.end_date,
                days_remaining=max(0, (sub.end_date - today).days),
            )
            for sub in exp_subs
        ]

        return DashboardOverviewOut(
            kpis=kpis,
            revenue_trends=revenue_trends,
            plan_distribution=plan_distribution,
            recent_subscriptions=recent_subscriptions,
            expiring_soon=expiring_soon,
        )
