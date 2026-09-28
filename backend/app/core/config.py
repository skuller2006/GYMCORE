from pydantic_settings import BaseSettings
from typing import List
import json


class Settings(BaseSettings):
    # ─── App ───
    APP_NAME: str = "GymCore"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    # ─── Database ───
    DATABASE_URL: str = "postgresql+asyncpg://gymcore:gymcore_dev_password@localhost:5432/gymcore"
    # Sync URL for Alembic migrations
    @property
    def DATABASE_URL_SYNC(self) -> str:
        return self.DATABASE_URL.replace("+asyncpg", "")

    # ─── Redis ───
    REDIS_URL: str = "redis://localhost:6379/0"

    # ─── Auth ───
    SECRET_KEY: str = "change-this-to-a-random-secret-key-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ─── CORS ───
    BACKEND_CORS_ORIGINS: str = '["http://localhost:5173","http://localhost:3000"]'

    @property
    def cors_origins(self) -> List[str]:
        return json.loads(self.BACKEND_CORS_ORIGINS)

    # ─── Seed Admin ───
    SEED_ADMIN_EMAIL: str = "admin@gymcore.local"
    SEED_ADMIN_PASSWORD: str = "Admin@12345"
    SEED_ADMIN_NAME: str = "GymCore Admin"

    # ─── Gym Defaults ───
    DEFAULT_CURRENCY: str = "INR"
    DEFAULT_TIMEZONE: str = "Asia/Kolkata"

    # ─── Email ───
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@gymcore.local"
    SMTP_TLS: bool = True

    # ─── Razorpay ───
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""

    # ─── WhatsApp ───
    WHATSAPP_API_URL: str = ""
    WHATSAPP_API_TOKEN: str = ""

    # ─── AI / LLM ───
    LLM_PROVIDER: str = ""
    LLM_API_KEY: str = ""
    LLM_MODEL: str = ""

    model_config = {
        "env_file": ".env",
        "case_sensitive": True,
        "extra": "ignore",
    }


settings = Settings()
