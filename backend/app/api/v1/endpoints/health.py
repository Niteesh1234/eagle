from fastapi import APIRouter

from app.db import check_mongo_connection

router = APIRouter(tags=["health"])


@router.get("/health", summary="Health check")
def health_check() -> dict[str, str | bool]:
    database_connected = check_mongo_connection()
    return {
        "status": "ok" if database_connected else "degraded",
        "database": "mongodb",
        "database_connected": database_connected,
    }
