from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

SportType = Literal["running", "cycling", "swimming", "strength", "other"]
DataSource = Literal["garmin", "demo"]

ZONE_NAMES = {
    1: "Recovery",
    2: "Aerobic",
    3: "Tempo",
    4: "Threshold",
    5: "Peak / VO2",
}


class ZoneStat(BaseModel):
    zone: int = Field(ge=1, le=5)
    name: str
    bpm_range: str
    seconds: float = 0.0
    percentage: float = 0.0


class ActivitySummary(BaseModel):
    id: str
    name: str
    sport_type: SportType
    start_time: str
    duration_seconds: float
    distance_meters: float = 0.0
    elevation_gain_m: float = 0.0
    avg_hr: Optional[int] = None
    max_hr: Optional[int] = None
    calories: int = 0
    avg_speed_mps: float = 0.0
    avg_cadence: Optional[float] = None
    avg_power: Optional[float] = None
    training_load: float = 0.0
    aerobic_te: float = 0.0
    anaerobic_te: float = 0.0
    zones: list[ZoneStat]
    has_hr_zones: bool = True
    location: Optional[str] = None


class TelemetryPoint(BaseModel):
    elapsed_sec: float
    distance_m: float
    hr: Optional[int] = None
    speed_mps: float = 0.0
    pace_sec_per_km: Optional[float] = None
    elevation_m: Optional[float] = None
    cadence: Optional[float] = None


class LapSplit(BaseModel):
    lap_number: int
    distance_m: float
    duration_seconds: float
    avg_hr: Optional[int] = None
    max_hr: Optional[int] = None
    avg_speed_mps: float = 0.0
    elevation_gain_m: float = 0.0


class RoutePoint(BaseModel):
    lat: float
    lon: float
    hr: Optional[int] = None
    speed_mps: float = 0.0


class ActivityDetail(ActivitySummary):
    device_name: str = "Garmin Forerunner 965"
    telemetry: list[TelemetryPoint] = Field(default_factory=list)
    splits: list[LapSplit] = Field(default_factory=list)
    route: list[RoutePoint] = Field(default_factory=list)
    hr_zone_bounds: list[int] = Field(default_factory=list)


class DailyBreakdown(BaseModel):
    date: str
    day_label: str
    total_seconds: float
    distance_meters: float
    training_load: float
    by_zone_seconds: dict[str, float]
    by_sport_seconds: dict[str, float]
    activity_ids: list[str]


class SportBreakdownItem(BaseModel):
    sport_type: SportType
    label: str
    seconds: float
    distance_meters: float
    count: int
    percentage: float


class WeeklySummaryResponse(BaseModel):
    week_start: str
    week_end: str
    source: DataSource
    total_seconds: float
    prev_week_seconds: float
    seconds_delta_pct: Optional[float] = None
    total_distance_meters: float
    prev_week_distance_meters: float
    distance_delta_pct: Optional[float] = None
    total_elevation_m: float
    total_calories: int
    total_load: float
    prev_week_load: float
    load_delta_pct: Optional[float] = None
    activity_count: int
    avg_hr: Optional[int] = None
    zones: list[ZoneStat]
    polarity_label: str
    polarity_description: str
    daily: list[DailyBreakdown]
    sport_breakdown: list[SportBreakdownItem]
    activities: list[ActivitySummary]
    weekly_goal_seconds: float


class WeeklyTrendPoint(BaseModel):
    week_start: str
    week_label: str
    total_hours: float
    rolling_4w_hours: float
    distance_km: float
    training_load: float
    activity_count: int
    z1_pct: float
    z2_pct: float
    z3_pct: float
    z4_pct: float
    z5_pct: float
    z1_hours: float
    z2_hours: float
    z3_hours: float
    z4_hours: float
    z5_hours: float


class FitnessCurvePoint(BaseModel):
    date: str
    label: str
    ctl: float
    atl: float
    form: float
    daily_load: float


class EfficiencyPoint(BaseModel):
    activity_id: str
    date: str
    label: str
    name: str
    sport_type: SportType
    avg_hr: int
    speed_kph: float
    pace_sec_per_km: Optional[float] = None
    efficiency_factor: float


class HeatmapDay(BaseModel):
    date: str
    minutes: float
    load: float
    activity_count: int
    level: int = Field(ge=0, le=4)
    top_sport: Optional[SportType] = None


class TrendsResponse(BaseModel):
    weeks_count: int
    source: DataSource
    weekly_series: list[WeeklyTrendPoint]
    fitness_curve: list[FitnessCurvePoint]
    efficiency_series: list[EfficiencyPoint]
    heatmap: list[HeatmapDay]


class ActivitiesListResponse(BaseModel):
    source: DataSource
    total_count: int
    activities: list[ActivitySummary]


class StatusResponse(BaseModel):
    mode: Literal["auto", "garmin", "demo"]
    effective_source: DataSource
    garmin_configured: bool
    connected: bool
    last_synced_at: Optional[str] = None
    athlete_name: str
    error: Optional[str] = None
    has_demo_fallback: bool = True


class SyncResponse(BaseModel):
    ok: bool
    source: DataSource
    synced_at: str
    activity_count: int
    error: Optional[str] = None


class RecoveryDay(BaseModel):
    date: str
    day_label: str
    sleep_score: Optional[int] = None
    sleep_qualifier: Optional[str] = None
    sleep_seconds: float = 0.0
    deep_seconds: float = 0.0
    light_seconds: float = 0.0
    rem_seconds: float = 0.0
    awake_seconds: float = 0.0
    resting_hr: Optional[int] = None
    hrv_last_night: Optional[int] = None
    hrv_weekly_avg: Optional[int] = None
    hrv_baseline_low: Optional[int] = None
    hrv_baseline_high: Optional[int] = None
    hrv_status: Optional[str] = None
    avg_sleep_hr: Optional[int] = None
    avg_sleep_stress: Optional[float] = None
    body_battery_charged: Optional[int] = None


class RecoverySummaryResponse(BaseModel):
    start_date: str
    end_date: str
    source: DataSource
    avg_sleep_score: Optional[int] = None
    avg_sleep_seconds: float = 0.0
    avg_resting_hr: Optional[int] = None
    avg_hrv: Optional[int] = None
    latest: Optional[RecoveryDay] = None
    days: list[RecoveryDay] = Field(default_factory=list)
