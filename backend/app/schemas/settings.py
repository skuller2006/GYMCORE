from pydantic import BaseModel, Field
from typing import Optional, List, Any, Dict


class GymProfileSettings(BaseModel):
    name: str = "GYMCORE Fitness Center"
    tagline: str = "Precision Cardio & Machine Conditioning"
    address: str = "Plot 42, Silicon Valley High Street, Financial District"
    city: str = "Hyderabad"
    phone: str = "+91 98765 43210"
    email: str = "contact@gymcore.local"
    currency: str = "INR"
    timezone: str = "Asia/Kolkata"
    tax_identifier: Optional[str] = "36AAAAA0000A1Z5"
    tax_rate_percent: int = 18


class MembershipRulesSettings(BaseModel):
    allow_early_renewal: bool = True
    early_renewal_default_start: str = "expiry_date"
    max_freeze_days_per_year: int = 30
    min_freeze_duration_days: int = 7
    extend_expiry_on_freeze: bool = True
    expiry_reminder_days: List[int] = [7, 3, 1, 0]


class InvoiceConfigSettings(BaseModel):
    prefix: str = "GC-INV-"
    next_number: int = 1001


class AllSettingsOut(BaseModel):
    gym_profile: GymProfileSettings
    membership_rules: MembershipRulesSettings
    invoice_config: InvoiceConfigSettings


class AllSettingsUpdate(BaseModel):
    gym_profile: Optional[Dict[str, Any]] = None
    membership_rules: Optional[Dict[str, Any]] = None
    invoice_config: Optional[Dict[str, Any]] = None
