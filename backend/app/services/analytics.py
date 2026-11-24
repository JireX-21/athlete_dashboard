from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Optional

from app.models import (
    ZONE_NAMES,
    ActivitySummary,
    DailyBreakdown,
    DataSource,
    EfficiencyPoint,
    FitnessCurvePoint,
    HeatmapDay,
    SportBreakdownItem,
    SportType,
    TrendsResponse,
    WeeklySummaryResponse,
    WeeklyTrendPoint,
    ZoneStat,
)
from app.services.demo_data import build_zone_stats

SPORT_LABELS: dict[SportType, str] = {
    "running": "Running",
    "cycling": "Cycling",
    "swimming": "Swimming",
    "trail": "Trail Running",
    "strength": "Strength & Mobility",
    "other": "Other",
}

DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def _parse_activity_date(act: ActivitySummary) -> date:
    return datetime.fromisoformat(act.start_time.replace("Z", "+00:00")).date()


def _pct_delta(current: float, previous: float) -> Optional[float]:
    if previous <= 0:
        return None
    return round(((current - previous) / previous) * 100.0, 1)


def _classify_polarity(zones: list[ZoneStat], total_seconds: float) -> tuple[str, str]:
    if total_seconds <= 0:
        return "Rest Week", "No recorded training time during this week."

    z1_z2 = (zones[0].percentage + zones[1].percentage)
    z3 = zones[2].percentage
    z4_z5 = (zones[3].percentage + zones[4].percentage)

    if total_seconds < 7200 and z4_z5 < 15:
        return "Recovery Week", f"{z1_z2:.0f}% low-intensity volume supporting adaptation and freshness."
    if z1_z2 >= 72 and z4_z5 >= 10 and z3 <= 18:
        return "Polarized 80/20", f"{z1_z2:.0f}% aerobic base (Z1–Z2) paired with {z4_z5:.0f}% high-intensity stimulus."
    if z1_z2 >= 58 and z3 >= z4_z5:
        return "Pyramidal Build", f"Classic progressive pyramid: {z1_z2:.0f}% Z1–Z2, {z3:.0f}% tempo, {z4_z5:.0f}% threshold+."
    if z3 + z4_z5 >= 48:
        return "Threshold Focus", f"High tempo & threshold density ({z3 + z4_z5:.0f}% in Z3–Z5) driving race pace."
    return "Base Builder", f"Steady aerobic development with {z1_z2:.0f}% spent in Z1–Z2."


def compute_weekly_summary(
    activities: list[ActivitySummary],
    source: DataSource,
    week_offset: int = 0,
    sport_filter: str = "all",
    max_hr: int = 190,
    weekly_goal_hours: float = 8.0,
    reference_date: Optional[date] = None,
) -> WeeklySummaryResponse:
    """Aggregate weekly KPIs, Mon-Sun stacks, HR zones, and WoW comparisons."""
    today = reference_date or date.today()
    base_monday = today - timedelta(days=today.weekday())
    week_start = base_monday + timedelta(days=7 * week_offset)
    week_end = week_start + timedelta(days=6)
    prev_start = week_start - timedelta(days=7)
    prev_end = week_start - timedelta(days=1)

    filtered = [
        a for a in activities
        if sport_filter == "all" or a.sport_type == sport_filter
    ]

    week_acts: list[ActivitySummary] = []
    prev_acts: list[ActivitySummary] = []

    for a in filtered:
        d = _parse_activity_date(a)
        if week_start <= d <= week_end:
            week_acts.append(a)
        elif prev_start <= d <= prev_end:
            prev_acts.append(a)

    week_acts.sort(key=lambda a: a.start_time, reverse=True)

    bounds = [
        round(max_hr * 0.50),
        round(max_hr * 0.60),
        round(max_hr * 0.70),
        round(max_hr * 0.80),
        round(max_hr * 0.90),
        max_hr,
    ]

    zone_totals = [0.0, 0.0, 0.0, 0.0, 0.0]
    for a in week_acts:
        for z in a.zones:
            zone_totals[z.zone - 1] += z.seconds

    zones = build_zone_stats(zone_totals, bounds)
    total_seconds = round(sum(a.duration_seconds for a in week_acts), 1)
    prev_seconds = round(sum(a.duration_seconds for a in prev_acts), 1)

    total_distance = round(sum(a.distance_meters for a in week_acts), 1)
    prev_distance = round(sum(a.distance_meters for a in prev_acts), 1)

    total_load = round(sum(a.training_load for a in week_acts), 1)
    prev_load = round(sum(a.training_load for a in prev_acts), 1)

    total_elev = round(sum(a.elevation_gain_m for a in week_acts), 1)
    total_cals = int(sum(a.calories for a in week_acts))

    hr_weighted = sum((a.avg_hr or 0) * a.duration_seconds for a in week_acts if a.avg_hr)
    hr_dur = sum(a.duration_seconds for a in week_acts if a.avg_hr)
    avg_hr = round(hr_weighted / hr_dur) if hr_dur > 0 else None

    # Mon..Sun buckets
    daily: list[DailyBreakdown] = []
    for day_idx in range(7):
        d = week_start + timedelta(days=day_idx)
        day_acts = [a for a in week_acts if _parse_activity_date(a) == d]
        z_map = {f"z{z}": 0.0 for z in range(1, 6)}
        s_map: dict[str, float] = {s: 0.0 for s in SPORT_LABELS}
        for a in day_acts:
            for z in a.zones:
                z_map[f"z{z.zone}"] = round(z_map[f"z{z.zone}"] + z.seconds, 1)
            s_map[a.sport_type] = round(s_map[a.sport_type] + a.duration_seconds, 1)

        daily.append(
            DailyBreakdown(
                date=d.isoformat(),
                day_label=DAY_LABELS[day_idx],
                total_seconds=round(sum(a.duration_seconds for a in day_acts), 1),
                distance_meters=round(sum(a.distance_meters for a in day_acts), 1),
                training_load=round(sum(a.training_load for a in day_acts), 1),
                by_zone_seconds=z_map,
                by_sport_seconds=s_map,
                activity_ids=[a.id for a in day_acts],
            )
        )

    # Sport breakdown
    sport_agg: dict[SportType, dict[str, float | int]] = {}
    for a in week_acts:
        if a.sport_type not in sport_agg:
            sport_agg[a.sport_type] = {"seconds": 0.0, "distance": 0.0, "count": 0}
        sport_agg[a.sport_type]["seconds"] = float(sport_agg[a.sport_type]["seconds"]) + a.duration_seconds
        sport_agg[a.sport_type]["distance"] = float(sport_agg[a.sport_type]["distance"]) + a.distance_meters
        sport_agg[a.sport_type]["count"] = int(sport_agg[a.sport_type]["count"]) + 1

    sport_breakdown = [
        SportBreakdownItem(
            sport_type=st,
            label=SPORT_LABELS[st],
            seconds=round(float(vals["seconds"]), 1),
            distance_meters=round(float(vals["distance"]), 1),
            count=int(vals["count"]),
            percentage=round((float(vals["seconds"]) / total_seconds * 100.0), 1) if total_seconds > 0 else 0.0,
        )
        for st, vals in sorted(sport_agg.items(), key=lambda kv: float(kv[1]["seconds"]), reverse=True)
    ]

    polarity_label, polarity_desc = _classify_polarity(zones, total_seconds)

    return WeeklySummaryResponse(
        week_start=week_start.isoformat(),
        week_end=week_end.isoformat(),
        source=source,
        total_seconds=total_seconds,
        prev_week_seconds=prev_seconds,
        seconds_delta_pct=_pct_delta(total_seconds, prev_seconds),
        total_distance_meters=total_distance,
        prev_week_distance_meters=prev_distance,
        distance_delta_pct=_pct_delta(total_distance, prev_distance),
        total_elevation_m=total_elev,
        total_calories=total_cals,
        total_load=total_load,
        prev_week_load=prev_load,
        load_delta_pct=_pct_delta(total_load, prev_load),
        activity_count=len(week_acts),
        avg_hr=avg_hr,
        zones=zones,
        polarity_label=polarity_label,
        polarity_description=polarity_desc,
        daily=daily,
        sport_breakdown=sport_breakdown,
        activities=week_acts,
        weekly_goal_seconds=round(weekly_goal_hours * 3600.0, 1),
    )


def compute_trends(
    activities: list[ActivitySummary],
    source: DataSource,
    weeks: int = 12,
    sport_filter: str = "all",
    reference_date: Optional[date] = None,
) -> TrendsResponse:
    """Compute multi-week volume, zone shift, ATL/CTL/Form fitness curve, efficiency, and 84-day heatmap."""
    weeks = max(4, min(24, weeks))
    today = reference_date or date.today()
    current_monday = today - timedelta(days=today.weekday())

    filtered = [
        a for a in activities
        if sport_filter == "all" or a.sport_type == sport_filter
    ]

    # Weekly series
    raw_weeks: list[dict] = []
    for i in range(weeks - 1, -1, -1):
        w_start = current_monday - timedelta(days=7 * i)
        w_end = w_start + timedelta(days=6)
        w_acts = [a for a in filtered if w_start <= _parse_activity_date(a) <= w_end]

        tot_sec = sum(a.duration_seconds for a in w_acts)
        z_sec = [0.0] * 5
        for a in w_acts:
            for z in a.zones:
                z_sec[z.zone - 1] += z.seconds
        z_sum = sum(z_sec) or 1.0

        z_pct = [round(z_sec[idx] / z_sum * 100.0, 1) if tot_sec > 0 else 0.0 for idx in range(5)]
        if tot_sec > 0:
            pct_drift = round(100.0 - sum(z_pct), 1)
            dom_idx = max(range(5), key=lambda k: z_pct[k])
            z_pct[dom_idx] = round(z_pct[dom_idx] + pct_drift, 1)

        raw_weeks.append(
            {
                "week_start": w_start.isoformat(),
                "week_label": w_start.strftime("%b %d"),
                "total_hours": round(tot_sec / 3600.0, 2),
                "distance_km": round(sum(a.distance_meters for a in w_acts) / 1000.0, 1),
                "training_load": round(sum(a.training_load for a in w_acts), 1),
                "activity_count": len(w_acts),
                "z_pct": z_pct,
                "z_hours": [round(z_sec[idx] / 3600.0, 2) for idx in range(5)],
            }
        )

    weekly_series: list[WeeklyTrendPoint] = []
    for idx, rw in enumerate(raw_weeks):
        window = raw_weeks[max(0, idx - 3) : idx + 1]
        rolling = round(sum(item["total_hours"] for item in window) / len(window), 2)
        weekly_series.append(
            WeeklyTrendPoint(
                week_start=rw["week_start"],
                week_label=rw["week_label"],
                total_hours=rw["total_hours"],
                rolling_4w_hours=rolling,
                distance_km=rw["distance_km"],
                training_load=rw["training_load"],
                activity_count=rw["activity_count"],
                z1_pct=rw["z_pct"][0],
                z2_pct=rw["z_pct"][1],
                z3_pct=rw["z_pct"][2],
                z4_pct=rw["z_pct"][3],
                z5_pct=rw["z_pct"][4],
                z1_hours=rw["z_hours"][0],
                z2_hours=rw["z_hours"][1],
                z3_hours=rw["z_hours"][2],
                z4_hours=rw["z_hours"][3],
                z5_hours=rw["z_hours"][4],
            )
        )

    # Daily load map over last 140 days so CTL (42-day EWMA) warms up accurately before displaying `weeks * 7` days
    display_days = weeks * 7
    warmup_days = max(display_days, 126)
    first_day = today - timedelta(days=warmup_days - 1)
    display_start = today - timedelta(days=display_days - 1)

    daily_acts_map: dict[date, list[ActivitySummary]] = {}
    for a in filtered:
        d = _parse_activity_date(a)
        daily_acts_map.setdefault(d, []).append(a)

    ctl = 36.0
    atl = 36.0
    alpha_ctl = 2.0 / (42.0 + 1.0)
    alpha_atl = 2.0 / (7.0 + 1.0)

    fitness_curve: list[FitnessCurvePoint] = []
    for offset in range(warmup_days):
        d = first_day + timedelta(days=offset)
        day_load = sum(a.training_load for a in daily_acts_map.get(d, []))
        ctl = ctl + alpha_ctl * (day_load - ctl)
        atl = atl + alpha_atl * (day_load - atl)
        form = ctl - atl
        if d >= display_start:
            ctl_r = round(ctl, 1)
            atl_r = round(atl, 1)
            fitness_curve.append(
                FitnessCurvePoint(
                    date=d.isoformat(),
                    label=d.strftime("%b %d"),
                    ctl=ctl_r,
                    atl=atl_r,
                    form=round(ctl_r - atl_r, 1),
                    daily_load=round(day_load, 1),
                )
            )

    # Aerobic efficiency series for runs/trails/cycling in window
    efficiency_series: list[EfficiencyPoint] = []
    window_acts = sorted(
        [
            a
            for a in filtered
            if display_start <= _parse_activity_date(a) <= today
            and a.sport_type in ("running", "trail", "cycling")
            and a.avg_hr
            and a.avg_hr > 90
            and a.avg_speed_mps > 0.5
        ],
        key=lambda a: a.start_time,
    )
    for a in window_acts:
        d = _parse_activity_date(a)
        # Efficiency Factor = speed (m/min) / avg_hr
        ef = round((a.avg_speed_mps * 60.0) / float(a.avg_hr), 2)
        pace_sec = round(1000.0 / a.avg_speed_mps, 1) if a.sport_type in ("running", "trail") else None
        efficiency_series.append(
            EfficiencyPoint(
                activity_id=a.id,
                date=d.isoformat(),
                label=d.strftime("%b %d"),
                name=a.name,
                sport_type=a.sport_type,
                avg_hr=int(a.avg_hr),
                speed_kph=round(a.avg_speed_mps * 3.6, 1),
                pace_sec_per_km=pace_sec,
                efficiency_factor=ef,
            )
        )

    # 84-day (12-week) calendar heatmap aligned to Monday..Sunday grid ending on current week's Sunday
    end_sunday = current_monday + timedelta(days=6)
    heatmap_start = end_sunday - timedelta(days=83)
    heatmap: list[HeatmapDay] = []

    for offset in range(84):
        d = heatmap_start + timedelta(days=offset)
        day_list = daily_acts_map.get(d, [])
        minutes = round(sum(a.duration_seconds for a in day_list) / 60.0, 1)
        load = round(sum(a.training_load for a in day_list), 1)
        top_sport = None
        if day_list:
            top_act = max(day_list, key=lambda a: a.duration_seconds)
            top_sport = top_act.sport_type

        if minutes <= 0:
            lvl = 0
        elif minutes < 35:
            lvl = 1
        elif minutes < 65:
            lvl = 2
        elif minutes < 105:
            lvl = 3
        else:
            lvl = 4

        heatmap.append(
            HeatmapDay(
                date=d.isoformat(),
                minutes=minutes,
                load=load,
                activity_count=len(day_list),
                level=lvl,
                top_sport=top_sport,
            )
        )

    return TrendsResponse(
        weeks_count=weeks,
        source=source,
        weekly_series=weekly_series,
        fitness_curve=fitness_curve,
        efficiency_series=efficiency_series,
        heatmap=heatmap,
    )
