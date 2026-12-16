from fastapi import APIRouter

from app.api.v1 import (
    admin,
    ai_rag,
    applications,
    auth_profile,
    benefits,
    documents_ocr,
    engagement,
    family,
    grievances,
    guidance,
    opportunities,
    privacy_security,
    recommendations,
    schemes,
)

api_router = APIRouter()
api_router.include_router(auth_profile.router)
api_router.include_router(schemes.router)
api_router.include_router(recommendations.router)
api_router.include_router(guidance.router)
api_router.include_router(engagement.router)
api_router.include_router(ai_rag.router)
api_router.include_router(benefits.router)
api_router.include_router(applications.router)
api_router.include_router(documents_ocr.router)
api_router.include_router(family.router)
api_router.include_router(grievances.router)
api_router.include_router(opportunities.router)
api_router.include_router(privacy_security.router)
api_router.include_router(admin.router)
