from __future__ import annotations

import math
import random
from datetime import date, datetime, timedelta
from typing import Optional

from app.models import (
    ZONE_NAMES,
    ActivityDetail,
    ActivitySummary,
    LapSplit,
    RecoveryDay,
    RoutePoint,
    SportType,
    TelemetryPoint,
    ZoneStat,
)


def build_zone_stats(zone_seconds: list[float], bounds: list[int]) -> list[ZoneStat]:
    """Build ordered Z1..Z5 ZoneStat objects from seconds and 6 BPM bounds."""
    total = sum(max(0.0, s) for s in zone_seconds)
    stats: list[ZoneStat] = []
    for idx in range(5):
        sec = round(max(0.0, zone_seconds[idx]), 1)
        pct = round((sec / total * 100.0), 1) if total > 0 else 0.0
        low = bounds[idx]
        high = bounds[idx + 1]
        bpm_range = f"{low}–{high} bpm" if idx < 4 else f"{low}+ bpm"
        stats.append(
            ZoneStat(
                zone=idx + 1,
                name=ZONE_NAMES[idx + 1],
                bpm_range=bpm_range,
                seconds=sec,
                percentage=pct,
            )
        )
    return stats


def _week_monday(d: date) -> date:
    return d - timedelta(days=d.weekday())


def _zone_weights_for_profile(profile: str) -> list[float]:
    profiles = {
        "easy": [0.18, 0.66, 0.13, 0.03, 0.0],
        "long": [0.14, 0.58, 0.21, 0.06, 0.01],
        "tempo": [0.08, 0.26, 0.42, 0.21, 0.03],
        "intervals": [0.12, 0.25, 0.18, 0.26, 0.19],
        "recovery": [0.46, 0.48, 0.06, 0.0, 0.0],
        "strength": [0.38, 0.42, 0.16, 0.04, 0.0],
        "trail": [0.13, 0.42, 0.26, 0.14, 0.05],
    }
    return profiles.get(profile, profiles["easy"])


def generate_demo_activities(
    max_hr: int = 190,
    resting_hr: int = 52,
    reference_date: Optional[date] = None,
) -> list[ActivitySummary]:
    """Generate a deterministic 12-week realistic multisport Garmin dataset."""
    today = reference_date or date.today()
    current_monday = _week_monday(today)
    bounds = [
        round(max_hr * 0.50),
        round(max_hr * 0.60),
        round(max_hr * 0.70),
        round(max_hr * 0.80),
        round(max_hr * 0.90),
        max_hr,
    ]
    rng = random.Random(2026)

    # Weekly schedule templates (day_offset 0=Mon .. 6=Sun)
    # Mix of build weeks, peak weeks, and a deload every 4th week
    week_scales = [
        0.74, 0.82, 0.90, 0.66,  # Block 1: Base + recovery
        0.86, 0.95, 1.04, 0.72,  # Block 2: Build + recovery
        0.96, 1.08, 1.14, 1.02,  # Block 3: Peak + current week
    ]

    templates: list[tuple[int, SportType, str, str, int, float, float, str]] = [
        # (weekday, sport, title, profile, base_min, base_km, base_elev, location)
        (0, "running", "Morning Zone 2 Base Run", "easy", 48, 9.2, 75, "Vltava Riverbank"),
        (1, "strength", "Core & Posterior Chain Mobility", "strength", 42, 0.0, 0, "Home Gym"),
        (2, "running", "Threshold Cruise Intervals 5×1km", "intervals", 56, 11.4, 90, "Letná Park Track"),
        (3, "cycling", "Endurance Aero Spin", "tempo", 74, 34.5, 340, "Karlštejn Loop"),
        (4, "swimming", "2.4km Aerobic Pool Sets", "easy", 44, 2.4, 0, "Podolí Aquatics"),
        (5, "running", "Ridge Progressive Long Run", "long", 96, 15.8, 520, "Brdy Highlands"),
        (6, "cycling", "Sunday Peloton Endurance Ride", "long", 125, 58.0, 680, "Křivoklátsko"),
    ]

    # Current week slightly biased so today always has recent workouts and crisp stats
    activities: list[ActivitySummary] = []
    act_counter = 1001

    for week_idx, scale in enumerate(week_scales):
        weeks_ago = (len(week_scales) - 1) - week_idx
        monday = current_monday - timedelta(days=7 * weeks_ago)

        for day_offset, sport, base_name, profile, base_min, base_km, base_elev, loc in templates:
            act_date = monday + timedelta(days=day_offset)
            if act_date > today:
                continue

            # Skip one occasional session on deload weeks or randomly on Mon/Fri for natural variance
            if scale < 0.73 and day_offset in (3, 4) and rng.random() < 0.45:
                continue
            if day_offset == 4 and rng.random() < 0.22:
                continue

            jitter = rng.uniform(0.90, 1.12)
            # Slight progression in speed/efficiency across the 12 weeks
            fitness_gain = 1.0 + (week_idx / 11.0) * 0.07

            duration_sec = round(base_min * 60 * scale * jitter)
            duration_sec = max(1500, duration_sec)
            distance_m = round(base_km * 1000 * scale * jitter * (fitness_gain if sport in ("running", "cycling") else 1.0), 1)
            if sport == "strength":
                distance_m = 0.0
            elevation_m = round(base_elev * scale * rng.uniform(0.85, 1.18), 1)

            weights = _zone_weights_for_profile(profile)
            noisy_weights = [max(0.0, w * rng.uniform(0.84, 1.16)) for w in weights]
            w_sum = sum(noisy_weights) or 1.0
            zone_secs = [round(duration_sec * (w / w_sum), 1) for w in noisy_weights]
            # Fix rounding drift on dominant zone
            drift = round(duration_sec - sum(zone_secs), 1)
            dominant_idx = max(range(5), key=lambda i: zone_secs[i])
            zone_secs[dominant_idx] = round(zone_secs[dominant_idx] + drift, 1)

            zone_stats = build_zone_stats(zone_secs, bounds)

            # Compute realistic avg_hr from weighted zone midpoints
            mid_hrs = [
                (bounds[0] + bounds[1]) / 2,
                (bounds[1] + bounds[2]) / 2,
                (bounds[2] + bounds[3]) / 2,
                (bounds[3] + bounds[4]) / 2,
                (bounds[4] + bounds[5]) / 2,
            ]
            avg_hr = round(sum(zone_secs[i] * mid_hrs[i] for i in range(5)) / duration_sec)
            # Efficiency improvement lowers HR by a couple bpm over 12 weeks for easy efforts
            if profile in ("easy", "long"):
                avg_hr = max(resting_hr + 45, avg_hr - round((week_idx / 11.0) * 4))
            max_hr_act = min(max_hr, avg_hr + rng.randint(14, 28) if profile in ("intervals", "trail", "tempo") else avg_hr + rng.randint(8, 16))

            avg_speed = round(distance_m / duration_sec, 3) if distance_m > 0 else 0.0

            # Training load & TE proportional to high-zone minutes
            intensity_factor = (
                zone_secs[0] * 0.55
                + zone_secs[1] * 1.0
                + zone_secs[2] * 1.65
                + zone_secs[3] * 2.45
                + zone_secs[4] * 3.4
            ) / 60.0
            training_load = round(intensity_factor * rng.uniform(0.95, 1.08), 1)

            aerobic_te = round(min(5.0, max(1.4, (duration_sec / 3600.0) * 2.1 + (zone_secs[2] + zone_secs[3]) / duration_sec * 2.2)), 1)
            anaerobic_te = round(min(4.8, max(0.1, ((zone_secs[3] * 0.6 + zone_secs[4] * 1.8) / duration_sec) * 6.5)), 1)

            calories = round((duration_sec / 60.0) * (9.5 + (avg_hr - 115) * 0.14))
            calories = max(180, calories)

            cadence = None
            power = None
            if sport == "running":
                cadence = round(rng.uniform(174, 184), 1)
            elif sport == "cycling":
                cadence = round(rng.uniform(86, 94), 1)
                power = round(rng.uniform(205, 255) * fitness_gain, 1)
            elif sport == "swimming":
                cadence = round(rng.uniform(28, 34), 1)

            hour = 6 if day_offset in (0, 2, 4) else (7 if day_offset in (5, 6) else 17)
            minute = rng.choice([0, 15, 30, 45])
            start_dt = datetime(act_date.year, act_date.month, act_date.day, hour, minute, 0)

            act_id = f"demo-{act_counter}"
            act_counter += 1

            activities.append(
                ActivitySummary(
                    id=act_id,
                    name=base_name,
                    sport_type=sport,
                    start_time=start_dt.isoformat(),
                    duration_seconds=float(duration_sec),
                    distance_meters=float(distance_m),
                    elevation_gain_m=float(elevation_m),
                    avg_hr=avg_hr,
                    max_hr=max_hr_act,
                    calories=calories,
                    avg_speed_mps=avg_speed,
                    avg_cadence=cadence,
                    avg_power=power,
                    training_load=training_load,
                    aerobic_te=aerobic_te,
                    anaerobic_te=anaerobic_te,
                    zones=zone_stats,
                    has_hr_zones=True,
                    location=loc,
                )
            )

    activities.sort(key=lambda a: a.start_time, reverse=True)
    return activities


def generate_demo_activity_detail(
    summary: ActivitySummary,
    max_hr: int = 190,
) -> ActivityDetail:
    """Deterministically synthesize realistic telemetry, lap splits, and GPS route for a demo activity."""
    seed_val = sum(ord(ch) for ch in summary.id) * 97
    rng = random.Random(seed_val)
    bounds = [
        round(max_hr * 0.50),
        round(max_hr * 0.60),
        round(max_hr * 0.70),
        round(max_hr * 0.80),
        round(max_hr * 0.90),
        max_hr,
    ]

    n_points = 140
    dur = max(300.0, summary.duration_seconds)
    dist = summary.distance_meters
    avg_hr = float(summary.avg_hr or 145)
    max_hr_act = float(summary.max_hr or min(max_hr, int(avg_hr + 18)))
    avg_speed = summary.avg_speed_mps if summary.avg_speed_mps > 0 else 0.0
    is_intervals = "interval" in summary.name.lower() or "threshold" in summary.name.lower()

    telemetry: list[TelemetryPoint] = []
    elev = 220.0 + rng.uniform(-30, 80)

    for i in range(n_points):
        frac = i / (n_points - 1)
        elapsed = round(frac * dur, 1)
        cur_dist = round(frac * dist, 1)

        # Warmup ramp + main body + cooldown
        warmup = min(1.0, frac / 0.12)
        cooldown = 1.0 if frac < 0.88 else max(0.75, 1.0 - (frac - 0.88) * 1.8)

        if is_intervals and 0.14 <= frac <= 0.85:
            wave = math.sin((frac - 0.14) * math.pi * 10.0)
            hr_target = avg_hr + 14.0 * wave + rng.uniform(-2.5, 2.5)
            spd_factor = 1.0 + 0.18 * wave + rng.uniform(-0.03, 0.03)
        else:
            drift = frac * 7.0
            wave = math.sin(frac * math.pi * 3.5) * 4.5
            hr_target = (avg_hr - 18.0 * (1.0 - warmup) + drift + wave) * cooldown + rng.uniform(-2.0, 2.0)
            spd_factor = (0.90 + 0.12 * warmup + 0.06 * math.sin(frac * math.pi * 4.0)) * (0.95 if frac > 0.9 else 1.0)

        hr_val = int(max(92, min(max_hr_act, round(hr_target))))
        spd_val = round(max(0.0, avg_speed * spd_factor), 2) if avg_speed > 0 else 0.0
        pace_val = round(1000.0 / spd_val, 1) if spd_val > 0.4 else None

        if summary.elevation_gain_m > 0:
            elev_step = math.sin(frac * math.pi * 2.5) * (summary.elevation_gain_m / 60.0) + rng.uniform(-0.8, 1.1)
            elev = round(max(120.0, elev + elev_step), 1)
        else:
            elev = None

        cadence_val = None
        if summary.avg_cadence is not None:
            cadence_val = round(summary.avg_cadence + math.sin(frac * 12.0) * 2.2 + rng.uniform(-1.0, 1.0), 1)

        telemetry.append(
            TelemetryPoint(
                elapsed_sec=elapsed,
                distance_m=cur_dist,
                hr=hr_val,
                speed_mps=spd_val,
                pace_sec_per_km=pace_val,
                elevation_m=elev,
                cadence=cadence_val,
            )
        )

    # Lap splits
    splits: list[LapSplit] = []
    if dist >= 1000 and summary.sport_type in ("running", "swimming"):
        lap_len = 1000.0 if summary.sport_type != "swimming" else 400.0
        num_laps = max(1, min(20, int(math.ceil(dist / lap_len))))
        remaining_dist = dist
        remaining_dur = dur
        for lap in range(1, num_laps + 1):
            d_lap = min(lap_len, remaining_dist) if lap < num_laps else remaining_dist
            d_lap = max(100.0, round(d_lap, 1))
            weight = d_lap / max(1.0, dist)
            t_lap = round(dur * weight * rng.uniform(0.96, 1.04), 1)
            if lap == num_laps:
                t_lap = max(30.0, round(remaining_dur, 1))
            remaining_dist = max(0.0, remaining_dist - d_lap)
            remaining_dur = max(0.0, remaining_dur - t_lap)
            spd_lap = round(d_lap / max(1.0, t_lap), 2)
            lap_hr = int(min(max_hr_act, max(100, avg_hr + (lap - num_laps / 2) * 1.4 + rng.randint(-4, 5))))
            splits.append(
                LapSplit(
                    lap_number=lap,
                    distance_m=d_lap,
                    duration_seconds=t_lap,
                    avg_hr=lap_hr,
                    max_hr=min(int(max_hr_act), lap_hr + rng.randint(5, 11)),
                    avg_speed_mps=spd_lap,
                    elevation_gain_m=round(summary.elevation_gain_m / num_laps * rng.uniform(0.6, 1.4), 1),
                )
            )
    elif dist >= 2000 and summary.sport_type == "cycling":
        lap_len = 5000.0
        num_laps = max(1, min(14, int(math.ceil(dist / lap_len))))
        for lap in range(1, num_laps + 1):
            d_lap = round(dist / num_laps, 1)
            t_lap = round(dur / num_laps * rng.uniform(0.94, 1.06), 1)
            lap_hr = int(min(max_hr_act, max(100, avg_hr + rng.randint(-6, 8))))
            splits.append(
                LapSplit(
                    lap_number=lap,
                    distance_m=d_lap,
                    duration_seconds=t_lap,
                    avg_hr=lap_hr,
                    max_hr=min(int(max_hr_act), lap_hr + rng.randint(6, 14)),
                    avg_speed_mps=round(d_lap / max(1.0, t_lap), 2),
                    elevation_gain_m=round(summary.elevation_gain_m / num_laps * rng.uniform(0.5, 1.5), 1),
                )
            )

    # Organic GPS route for outdoor sports
    route: list[RoutePoint] = []
    if summary.sport_type in ("running", "cycling") and dist > 500:
        base_lat = 50.0755 + rng.uniform(-0.04, 0.04)
        base_lon = 14.4378 + rng.uniform(-0.05, 0.05)
        scale_deg = 0.012 if summary.sport_type == "cycling" else 0.0055
        phase = rng.uniform(0, math.pi * 2)
        freq = rng.choice([2, 3, 4])
        for idx, pt in enumerate(telemetry):
            theta = (idx / (len(telemetry) - 1)) * math.pi * 2.0 + phase
            r = scale_deg * (1.0 + 0.28 * math.sin(freq * theta) + 0.14 * math.cos(2 * theta))
            lat = round(base_lat + r * math.sin(theta) * 0.72, 6)
            lon = round(base_lon + r * math.cos(theta) * 1.15, 6)
            route.append(
                RoutePoint(
                    lat=lat,
                    lon=lon,
                    hr=pt.hr,
                    speed_mps=pt.speed_mps,
                )
            )

    return ActivityDetail(
        **summary.model_dump(),
        device_name="Garmin Forerunner 965" if summary.sport_type != "cycling" else "Garmin Edge 840",
        telemetry=telemetry,
        splits=splits,
        route=route,
        hr_zone_bounds=bounds,
    )


def generate_demo_recovery(
    start_date: date,
    end_date: date,
    resting_hr: int = 52,
) -> list[RecoveryDay]:
    """Deterministically synthesize daily sleep score, sleep stages, RHR, and HRV for demo mode."""
    days: list[RecoveryDay] = []
    cur = start_date
    while cur <= end_date:
        rng = random.Random(cur.toordinal() * 31 + 7)
        total_sleep = round(rng.uniform(6.7, 8.4) * 3600)
        deep_pct = rng.uniform(0.18, 0.25)
        rem_pct = rng.uniform(0.20, 0.27)
        awake_sec = round(rng.uniform(0, 12) * 60)
        deep_sec = round(total_sleep * deep_pct)
        rem_sec = round(total_sleep * rem_pct)
        light_sec = max(0, total_sleep - deep_sec - rem_sec)

        score = max(62, min(97, round(74 + (total_sleep / 3600 - 6.8) * 11 + rng.uniform(-5, 6))))
        qualifier = "EXCELLENT" if score >= 88 else ("GOOD" if score >= 76 else "FAIR")
        rhr = max(42, min(72, resting_hr + rng.randint(-3, 4)))
        hrv = max(45, min(115, round(78 + (score - 80) * 0.6 + rng.uniform(-7, 7))))
        hrv_weekly = round(hrv + rng.uniform(-3, 3))
        status = "BALANCED" if 68 <= hrv <= 104 else ("UNBALANCED" if hrv < 68 else "HIGH")

        days.append(
            RecoveryDay(
                date=cur.isoformat(),
                day_label=cur.strftime("%a"),
                sleep_score=score,
                sleep_qualifier=qualifier,
                sleep_seconds=float(total_sleep),
                deep_seconds=float(deep_sec),
                light_seconds=float(light_sec),
                rem_seconds=float(rem_sec),
                awake_seconds=float(awake_sec),
                resting_hr=rhr,
                hrv_last_night=hrv,
                hrv_weekly_avg=hrv_weekly,
                hrv_baseline_low=68,
                hrv_baseline_high=104,
                hrv_status=status,
                avg_sleep_hr=rhr + rng.randint(2, 5),
                avg_sleep_stress=round(rng.uniform(10.0, 20.0), 1),
                body_battery_charged=rng.randint(42, 74),
            )
        )
        cur += timedelta(days=1)
    return days
