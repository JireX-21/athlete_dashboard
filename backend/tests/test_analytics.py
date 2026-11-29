from __future__ import annotations

from datetime import date

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import app
from app.services.analytics import compute_trends, compute_weekly_summary
from app.services.demo_data import generate_demo_activities, generate_demo_activity_detail

client = TestClient(app)


def test_demo_activities_are_deterministic() -> None:
    ref = date(2026, 11, 24)
    first = generate_demo_activities(reference_date=ref)
    second = generate_demo_activities(reference_date=ref)

    assert len(first) >= 60
    assert len(first) == len(second)
    assert [a.id for a in first] == [a.id for a in second]
    assert [a.duration_seconds for a in first] == [a.duration_seconds for a in second]

    detail = generate_demo_activity_detail(first[0])
    assert len(detail.telemetry) == 140
    assert detail.hr_zone_bounds[-1] == 190


def test_weekly_summary_math_and_sport_filter() -> None:
    ref = date(2026, 11, 24)
    acts = generate_demo_activities(reference_date=ref)

    summary_all = compute_weekly_summary(acts, source="demo", week_offset=-1, sport_filter="all", reference_date=ref)
    assert summary_all.activity_count >= 5
    assert summary_all.total_seconds > 0
    assert len(summary_all.daily) == 7
    assert abs(sum(z.percentage for z in summary_all.zones) - 100.0) <= 0.6
    assert summary_all.seconds_delta_pct is not None

    summary_run = compute_weekly_summary(acts, source="demo", week_offset=-1, sport_filter="running", reference_date=ref)
    assert all(a.sport_type == "running" for a in summary_run.activities)
    assert summary_run.total_seconds < summary_all.total_seconds


def test_trends_atl_ctl_and_heatmap() -> None:
    ref = date(2026, 11, 24)
    acts = generate_demo_activities(reference_date=ref)
    trends = compute_trends(acts, source="demo", weeks=12, sport_filter="all", reference_date=ref)

    assert len(trends.weekly_series) == 12
    assert len(trends.fitness_curve) == 84
    assert len(trends.heatmap) == 84
    assert all(0 <= day.level <= 4 for day in trends.heatmap)
    assert len(trends.efficiency_series) > 10
    for pt in trends.fitness_curve:
        assert round(pt.ctl - pt.atl, 1) == pt.form


def test_api_endpoints_smoke() -> None:
    assert client.get("/api/health").status_code == 200

    status_resp = client.get("/api/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["effective_source"] in ("demo", "garmin")

    weekly_resp = client.get("/api/weekly?week_offset=0&sport=all&source=demo")
    assert weekly_resp.status_code == 200
    weekly_data = weekly_resp.json()
    assert len(weekly_data["daily"]) == 7
    assert len(weekly_data["zones"]) == 5

    list_resp = client.get("/api/activities?weeks=12&sport=all&source=demo")
    assert list_resp.status_code == 200
    activities = list_resp.json()["activities"]
    assert len(activities) > 0

    first_id = activities[0]["id"]
    detail_resp = client.get(f"/api/activities/{first_id}?source=demo")
    assert detail_resp.status_code == 200
    assert detail_resp.json()["id"] == first_id

    missing_resp = client.get("/api/activities/non-existent-id?source=demo")
    assert missing_resp.status_code == 404

    trends_resp = client.get("/api/trends?weeks=12&source=demo")
    assert trends_resp.status_code == 200
    assert len(trends_resp.json()["heatmap"]) == 84

    rec_week_resp = client.get("/api/recovery?week_offset=-1&source=demo")
    assert rec_week_resp.status_code == 200
    rec_week = rec_week_resp.json()
    assert len(rec_week["days"]) == 7
    assert rec_week["avg_sleep_score"] is not None
    assert rec_week["avg_resting_hr"] is not None
    assert rec_week["avg_hrv"] is not None

    rec_range_resp = client.get("/api/recovery?days=28&source=demo")
    assert rec_range_resp.status_code == 200
    assert len(rec_range_resp.json()["days"]) == 28


def test_personal_api_key_settings_detection() -> None:
    s = Settings(
        garmin_personal_api_key="test-key-123",
        garmin_mode="auto",
        athlete_max_hr="",  # type: ignore[arg-type]
        weekly_goal_hours="",  # type: ignore[arg-type]
        garmin_is_cn="",  # type: ignore[arg-type]
    )
    assert s.has_personal_api_key is True
    assert s.garmin_configured is True
    assert s.effective_source == "garmin"
    assert s.athlete_max_hr == 190
    assert s.weekly_goal_hours == 8.0
    assert s.garmin_is_cn is False

