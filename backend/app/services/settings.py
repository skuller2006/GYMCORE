from typing import Dict, Any, Optional
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.settings import GymSettings, AuditLog
from app.schemas.settings import (
    AllSettingsOut,
    GymProfileSettings,
    MembershipRulesSettings,
    InvoiceConfigSettings,
    AllSettingsUpdate,
)


class SettingsService:
    DEFAULT_SETTINGS = {
        "gym_profile": {
            "name": "GYMCORE Fitness Center",
            "tagline": "Precision Cardio & Machine Conditioning",
            "address": "Plot 42, Silicon Valley High Street, Financial District",
            "city": "Hyderabad",
            "phone": "+91 98765 43210",
            "email": "contact@gymcore.local",
            "currency": "INR",
            "timezone": "Asia/Kolkata",
            "tax_identifier": "36AAAAA0000A1Z5",
            "tax_rate_percent": 18,
        },
        "membership_rules": {
            "allow_early_renewal": True,
            "early_renewal_default_start": "expiry_date",
            "max_freeze_days_per_year": 30,
            "min_freeze_duration_days": 7,
            "extend_expiry_on_freeze": True,
            "expiry_reminder_days": [7, 3, 1, 0],
        },
        "invoice_config": {
            "prefix": "GC-INV-",
            "next_number": 1001,
        },
    }

    @staticmethod
    async def get_all_settings(db: AsyncSession) -> AllSettingsOut:
        stmt = select(GymSettings)
        rows = (await db.execute(stmt)).scalars().all()
        settings_dict = {s.key: s.value for s in rows}

        profile_data = settings_dict.get("gym_profile", SettingsService.DEFAULT_SETTINGS["gym_profile"])
        rules_data = settings_dict.get("membership_rules", SettingsService.DEFAULT_SETTINGS["membership_rules"])
        inv_data = settings_dict.get("invoice_config", SettingsService.DEFAULT_SETTINGS["invoice_config"])

        return AllSettingsOut(
            gym_profile=GymProfileSettings(**profile_data),
            membership_rules=MembershipRulesSettings(**rules_data),
            invoice_config=InvoiceConfigSettings(**inv_data),
        )

    @staticmethod
    async def update_settings(
        db: AsyncSession,
        data: AllSettingsUpdate,
        user_id: Optional[UUID] = None,
    ) -> AllSettingsOut:
        updates = {}
        if data.gym_profile is not None:
            updates["gym_profile"] = data.gym_profile
        if data.membership_rules is not None:
            updates["membership_rules"] = data.membership_rules
        if data.invoice_config is not None:
            updates["invoice_config"] = data.invoice_config

        for key, new_val in updates.items():
            stmt = select(GymSettings).where(GymSettings.key == key)
            setting = (await db.execute(stmt)).scalar_one_or_none()
            if not setting:
                setting = GymSettings(key=key, value=new_val, updated_by=user_id)
                db.add(setting)
            else:
                current_val = setting.value or {}
                if isinstance(current_val, dict) and isinstance(new_val, dict):
                    merged = {**current_val, **new_val}
                    setting.value = merged
                else:
                    setting.value = new_val
                setting.updated_by = user_id
                db.add(setting)

        # Audit log
        audit = AuditLog(
            user_id=user_id,
            action="update_settings",
            resource_type="gym_settings",
            details=updates,
        )
        db.add(audit)

        await db.commit()
        return await SettingsService.get_all_settings(db)
