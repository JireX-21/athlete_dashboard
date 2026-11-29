from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query

from app.config import get_settings
from app.models import (
    ActivitiesListResponse,
    ActivityDetail,
    RecoverySummaryResponse,
    StatusResponse,
    SyncResponse,
    TrendsResponse,
    WeeklySummaryResponse,
)
from app.services.analytics import compute_trends, compute_weekly_summary
from app.services.garmin_client import GarminService

router = APIRouter(prefix="/api", tags=["dashboard"])

_service: Optional[GarminService] = None


def get_garmin_service() -> GarminService:
    global _service
    if _service is None:
        _service = GarminService(get_settings())
    return _service


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/status", response_model=StatusResponse)
def get_status() -> StatusResponse:
    settings = get_settings()
    svc = get_garmin_service()
    return StatusResponse(
        mode=settings.garmin_mode,
        effective_source=settings.effective_source,
        garmin_configured=settings.garmin_configured,
        connected=svc.connected,
        last_synced_at=svc.last_synced_at,
        athlete_name=svc.athlete_name,
        error=svc.last_error,
        has_demo_fallback=True,
    )


@router.post("/sync", response_model=SyncResponse)
def sync_data(source: Literal["auto", "garmin", "demo"] = Query("auto")) -> SyncResponse:
    get_settings.cache_clear()
    svc = get_garmin_service()
    svc.settings = get_settings()
    svc.clear_cache()
    try:
        used_source, activities = svc.get_activities(weeks=14, requested_source=source, force_refresh=True)
        return SyncResponse(
            ok=True,
            source=used_source,
            synced_at=svc.last_synced_at or datetime.now().isoformat(timespec="seconds"),
            activity_count=len(activities),
            error=svc.last_error,
        )
    except Exception as exc:
        return SyncResponse(
            ok=False,
            source="garmin" if source == "garmin" else svc.resolve_source(source),
            synced_at=datetime.now().isoformat(timespec="seconds"),
            activity_count=0,
            error=str(exc),
        )


@router.get("/weekly", response_model=WeeklySummaryResponse)
def get_weekly(
    week_offset: int = Query(0, ge=-52, le=0),
    sport: str = Query("all"),
    source: Literal["auto", "garmin", "demo"] = Query("auto"),
) -> WeeklySummaryResponse:
    settings = get_settings()
    svc = get_garmin_service()
    try:
        used_source, activities = svc.get_activities(weeks=16, requested_source=source)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Garmin connection failed: {exc}") from exc

    return compute_weekly_summary(
        activities=activities,
        source=used_source,
        week_offset=week_offset,
        sport_filter=sport,
        max_hr=settings.athlete_max_hr,
        weekly_goal_hours=settings.weekly_goal_hours,
    )


@router.get("/activities", response_model=ActivitiesListResponse)
def get_activities(
    weeks: int = Query(12, ge=1, le=52),
    sport: str = Query("all"),
    search: str = Query(""),
    sort: Literal["date_desc", "duration_desc", "distance_desc", "load_desc", "hr_desc"] = Query("date_desc"),
    source: Literal["auto", "garmin", "demo"] = Query("auto"),
) -> ActivitiesListResponse:
    svc = get_garmin_service()
    try:
        used_source, activities = svc.get_activities(weeks=weeks, requested_source=source)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Garmin connection failed: {exc}") from exc

    q = search.strip().lower()
    filtered = [
        a
        for a in activities
        if (sport == "all" or a.sport_type == sport)
        and (not q or q in a.name.lower() or q in (a.location or "").lower() or q in a.sport_type.lower())
    ]

    if sort == "duration_desc":
        filtered.sort(key=lambda a: a.duration_seconds, reverse=True)
    elif sort == "distance_desc":
        filtered.sort(key=lambda a: a.distance_meters, reverse=True)
    elif sort == "load_desc":
        filtered.sort(key=lambda a: a.training_load, reverse=True)
    elif sort == "hr_desc":
        filtered.sort(key=lambda a: a.avg_hr or 0, reverse=True)
    else:
        filtered.sort(key=lambda a: a.start_time, reverse=True)

    return ActivitiesListResponse(
        source=used_source,
        total_count=len(filtered),
        activities=filtered,
    )


@router.get("/activities/{activity_id}", response_model=ActivityDetail)
def get_activity_detail(
    activity_id: str,
    source: Literal["auto", "garmin", "demo"] = Query("auto"),
) -> ActivityDetail:
    svc = get_garmin_service()
    try:
        result = svc.get_activity_detail(activity_id=activity_id, requested_source=source)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Garmin connection failed: {exc}") from exc

    if result is None:
        raise HTTPException(status_code=404, detail=f"Activity '{activity_id}' not found")
    _, detail = result
    return detail


@router.get("/trends", response_model=TrendsResponse)
def get_trends(
    weeks: int = Query(12, ge=4, le=24),
    sport: str = Query("all"),
    source: Literal["auto", "garmin", "demo"] = Query("auto"),
) -> TrendsResponse:
    svc = get_garmin_service()
    try:
        used_source, activities = svc.get_activities(weeks=max(weeks, 14), requested_source=source)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Garmin connection failed: {exc}") from exc

    return compute_trends(
        activities=activities,
        source=used_source,
        weeks=weeks,
        sport_filter=sport,
    )


@router.get("/recovery", response_model=RecoverySummaryResponse)
def get_recovery(
    days: int = Query(14, ge=1, le=90),
    week_offset: Optional[int] = Query(None, ge=-52, le=0),
    source: Literal["auto", "garmin", "demo"] = Query("auto"),
) -> RecoverySummaryResponse:
    svc = get_garmin_service()
    today = date.today()
    if week_offset is not None:
        base_monday = today - timedelta(days=today.weekday())
        start_d = base_monday + timedelta(days=7 * week_offset)
        end_d = min(today, start_d + timedelta(days=6)) if week_offset == 0 else start_d + timedelta(days=6)
    else:
        end_d = today
        start_d = today - timedelta(days=days - 1)

    try:
        return svc.get_recovery_summary(start_d=start_d, end_d=end_d, requested_source=source)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Garmin recovery fetch failed: {exc}") from exc
