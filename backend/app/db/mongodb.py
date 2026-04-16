"""MongoDB connection and query helpers for API endpoints."""

from __future__ import annotations

from typing import Any

from pymongo import MongoClient
from pymongo.database import Database
from pymongo.errors import PyMongoError

from app.core.config import get_settings


settings = get_settings()
_client: MongoClient | None = None


def get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(
            settings.mongo_uri,
            serverSelectionTimeoutMS=settings.mongo_server_selection_timeout_ms,
        )
    return _client


def get_database() -> Database:
    return get_client()[settings.mongo_db_name]


def check_mongo_connection() -> bool:
    try:
        get_client().admin.command("ping")
        return True
    except PyMongoError:
        return False


def get_collection_counts() -> dict[str, int]:
    try:
        database = get_database()
        names = sorted(database.list_collection_names())
        return {name: database[name].count_documents({}) for name in names}
    except PyMongoError:
        return {}


def fetch_collection_documents(collection_name: str, limit: int = 100) -> list[dict[str, Any]]:
    safe_limit = max(1, min(limit, 500))
    database = get_database()
    cursor = database[collection_name].find({}, {"_id": 0}).limit(safe_limit)
    return list(cursor)


def _sum_collection_field(collection_name: str, field_name: str) -> float:
    database = get_database()
    result = list(
        database[collection_name].aggregate(
            [{"$group": {"_id": None, "total": {"$sum": f"${field_name}"}}}]
        )
    )
    if not result:
        return 0.0
    return float(result[0].get("total", 0.0) or 0.0)


def fetch_dashboard_kpis() -> dict[str, Any]:
    counts = get_collection_counts()
    return {
        "database": settings.mongo_db_name,
        "total_customers": counts.get("customers", 0),
        "total_policies": counts.get("policies", 0),
        "total_claims": counts.get("claims", 0),
        "total_payments": counts.get("payments", 0),
        "total_support_tickets": counts.get("support_tickets", 0),
        "total_premium_amount": round(_sum_collection_field("policies", "premium_amount"), 2),
        "total_claim_requested_amount": round(
            _sum_collection_field("claims", "requested_amount"), 2
        ),
        "total_claim_approved_amount": round(
            _sum_collection_field("claims", "approved_amount"), 2
        ),
        "total_payments_amount": round(_sum_collection_field("payments", "amount"), 2),
    }


def fetch_dashboard_overview(limit_per_collection: int = 5) -> dict[str, Any]:
    safe_limit = max(1, min(limit_per_collection, 50))
    counts = get_collection_counts()

    preferred_collections = [
        "insurance_records",
        "customers",
        "agents",
        "policies",
        "claims",
        "payments",
        "support_tickets",
        "ui_metrics_daily",
    ]

    sample_data: dict[str, list[dict[str, Any]]] = {}
    for collection_name in preferred_collections:
        if collection_name in counts:
            sample_data[collection_name] = fetch_collection_documents(
                collection_name, limit=safe_limit
            )

    return {
        "database": settings.mongo_db_name,
        "collection_counts": counts,
        "sample_data": sample_data,
    }
