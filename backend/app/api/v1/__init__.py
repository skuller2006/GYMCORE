from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.members import router as members_router
from app.api.v1.plans import router as plans_router
from app.api.v1.subscriptions import router as subscriptions_router
from app.api.v1.payments import router as payments_router
from app.api.v1.workouts import router as workouts_router
from app.api.v1.expenses import router as expenses_router
from app.api.v1.analytics import router as analytics_router
from app.api.v1.notifications import router as notifications_router
from app.api.v1.settings import router as settings_router
from app.api.v1.reports import router as reports_router
from app.api.v1.trainers import router as trainers_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(members_router)
api_router.include_router(plans_router)
api_router.include_router(subscriptions_router)
api_router.include_router(payments_router)
api_router.include_router(workouts_router)
api_router.include_router(expenses_router)
api_router.include_router(analytics_router)
api_router.include_router(notifications_router)
api_router.include_router(settings_router)
api_router.include_router(reports_router)
api_router.include_router(trainers_router)
