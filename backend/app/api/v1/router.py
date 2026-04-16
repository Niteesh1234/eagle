from fastapi import APIRouter

from app.api.v1.endpoints.health import router as health_router
from app.api.v1.endpoints.records import router as records_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(records_router)