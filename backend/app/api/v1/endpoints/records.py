from fastapi import APIRouter, HTTPException, Query

from app.db import (
    fetch_collection_documents,
    fetch_dashboard_kpis,
    fetch_dashboard_overview,
    get_collection_counts,
)

router = APIRouter(prefix="/records", tags=["records"])


@router.get("/collections", summary="List available MongoDB collections")
def list_collections() -> dict[str, object]:
    counts = get_collection_counts()
    return {
        "collections": list(counts.keys()),
        "counts": counts,
    }


@router.get("/dashboard/overview", summary="Overview for UI dashboard")
def dashboard_overview(
    limit_per_collection: int = Query(5, ge=1, le=50),
) -> dict[str, object]:
    return fetch_dashboard_overview(limit_per_collection=limit_per_collection)


@router.get("/dashboard/kpis", summary="KPI cards for UI")
def dashboard_kpis() -> dict[str, object]:
    return fetch_dashboard_kpis()


@router.get("/{collection_name}", summary="Fetch records from any collection")
def fetch_collection(
    collection_name: str,
    limit: int = Query(100, ge=1, le=500),
) -> dict[str, object]:
    counts = get_collection_counts()
    if collection_name not in counts:
        raise HTTPException(status_code=404, detail="Collection not found")

    items = fetch_collection_documents(collection_name, limit=limit)
    return {
        "collection": collection_name,
        "count": len(items),
        "items": items,
    }
