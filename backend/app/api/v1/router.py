from fastapi import APIRouter

from app.api.v1 import admin, auth_profile, engagement, guidance, recommendations, schemes

api_router = APIRouter()
api_router.include_router(auth_profile.router)
api_router.include_router(schemes.router)
api_router.include_router(recommendations.router)
api_router.include_router(guidance.router)
api_router.include_router(engagement.router)
api_router.include_router(admin.router)
