from __future__ import annotations

import logging
import time
from datetime import date, datetime, timedelta
from typing import Any, Optional

import httpx

from app.config import Settings
from app.models import (
    ActivityDetail,
    ActivitySummary,
    DataSource,
    LapSplit,
    RoutePoint,
    SportType,
    TelemetryPoint,
)
from app.services.demo_data import (
    build_zone_stats,
    generate_demo_activities,
    generate_demo_activity_detail,
)

logger = logging.getLogger(__name__)

CACHE_TTL_SECONDS = 600.0


def map_garmin_sport(raw_type: Optional[str]) -> SportType:
    if not raw_type:
        return "other"
    key = raw_type.lower()
    if "trail" in key:
        return "trail"
    if "run" in key or "treadmill" in key or "track" in key:
        return "running"
    if "cycl" in key or "bike" in key or "biking" in key or "ride" in key:
        return "cycling"
    if "swim" in key:
        return "swimming"
    if "strength" in key or "gym" in key or "yoga" in key or "pilates" in key or "mobility" in key:
        return "strength"
    return "other"


class GarminService:
    """Unified telemetry service supporting Garmin Connect, custom REST Bearer API, and Demo fallback."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._activities_cache: dict[str, tuple[float, list[ActivitySummary]]] = {}
        self._detail_cache: dict[str, tuple[float, ActivityDetail]] = {}
        self._client: Any = None
        self._personal_bearer_token: Optional[str] = None
        self._personal_token_fetched_at: float = 0.0
        self.last_synced_at: Optional[str] = None
        self.last_error: Optional[str] = None
        self.athlete_name: str = "Demo Athlete" if settings.effective_source == "demo" else "Garmin Athlete"
        self.connected: bool = settings.effective_source == "demo"

    def clear_cache(self) -> None:
        self._activities_cache.clear()
        self._detail_cache.clear()

    def resolve_source(self, requested: str = "auto") -> DataSource:
        if requested == "demo":
            return "demo"
        if requested == "garmin":
            return "garmin"
        return self.settings.effective_source

    def _ensure_garmin_client(self) -> Any:
        if self._client is not None:
            return self._client

        from garminconnect import Garmin

        tokenstore = self.settings.tokenstore_path
        tokenstore.mkdir(parents=True, exist_ok=True)

        client = Garmin(
            email=self.settings.garmin_email.strip(),
            password=self.settings.garmin_password.strip(),
            is_cn=self.settings.garmin_is_cn,
            return_on_mfa=True,
        )
        mfa_status, _ = client.login(str(tokenstore))
        if mfa_status == "needs_mfa":
            raise RuntimeError(
                "Garmin account requires MFA verification. Please authenticate once via CLI or disable MFA prompt."
            )

        try:
            profile = client.get_full_name()
            if profile:
                self.athlete_name = str(profile)
        except Exception:
            pass

        self._client = client
        return client

    def _normalize_garmin_summary(self, raw: dict[str, Any], client: Any = None) -> ActivitySummary:
        act_id = str(raw.get("activityId") or raw.get("id") or "")
        type_dto = raw.get("activityType") or {}
        type_key = type_dto.get("typeKey") if isinstance(type_dto, dict) else str(raw.get("sportType") or "")
        sport_type = map_garmin_sport(type_key)

        duration = float(raw.get("duration") or raw.get("elapsedDuration") or 0.0)
        distance = float(raw.get("distance") or 0.0)
        avg_speed = float(raw.get("averageSpeed") or (distance / duration if duration > 0 else 0.0))

        z_secs = [
            float(raw.get("hrTimeInZone_1") or 0.0),
            float(raw.get("hrTimeInZone_2") or 0.0),
            float(raw.get("hrTimeInZone_3") or 0.0),
            float(raw.get("hrTimeInZone_4") or 0.0),
            float(raw.get("hrTimeInZone_5") or 0.0),
        ]

        # Defensively fetch HR zones endpoint if missing on summary
        if sum(z_secs) <= 0 and client is not None and act_id:
            try:
                z_data = client.get_activity_hr_in_timezones(act_id)
                if isinstance(z_data, list):
                    for item in z_data:
                        z_num = int(item.get("zoneNumber") or 0)
                        if 1 <= z_num <= 5:
                            z_secs[z_num - 1] = float(item.get("secsInZone") or 0.0)
            except Exception:
                pass

        has_hr_zones = sum(z_secs) > 0
        if not has_hr_zones and duration > 0:
            # Estimate fallback zone distribution using average HR when zone telemetry isn't recorded
            avg_hr = raw.get("averageHR")
            if avg_hr:
                z_secs = self._estimate_zones_from_hr(float(avg_hr), duration)

        zones = build_zone_stats(z_secs, self.settings.hr_zone_bounds)

        start_local = str(raw.get("startTimeLocal") or raw.get("startTimeGMT") or datetime.now().isoformat())
        start_iso = start_local.replace(" ", "T")

        avg_hr_val = int(round(raw["averageHR"])) if raw.get("averageHR") else None
        max_hr_val = int(round(raw["maxHR"])) if raw.get("maxHR") else None
        cadence_val = raw.get("averageRunningCadenceInStepsPerMinute") or raw.get("averageBikingCadenceInRevPerMinute") or raw.get("averageSwimCadenceInStrokesPerMinute")

        return ActivitySummary(
            id=act_id,
            name=str(raw.get("activityName") or f"{sport_type.title()} Workout"),
            sport_type=sport_type,
            start_time=start_iso,
            duration_seconds=round(duration, 1),
            distance_meters=round(distance, 1),
            elevation_gain_m=round(float(raw.get("elevationGain") or 0.0), 1),
            avg_hr=avg_hr_val,
            max_hr=max_hr_val,
            calories=int(round(float(raw.get("calories") or 0.0))),
            avg_speed_mps=round(avg_speed, 3),
            avg_cadence=round(float(cadence_val), 1) if cadence_val else None,
            avg_power=round(float(raw["avgPower"]), 1) if raw.get("avgPower") else None,
            training_load=round(float(raw.get("activityTrainingLoad") or raw.get("trainingStressScore") or (duration / 60.0 * 1.15)), 1),
            aerobic_te=round(float(raw.get("aerobicTrainingEffect") or 0.0), 1),
            anaerobic_te=round(float(raw.get("anaerobicTrainingEffect") or 0.0), 1),
            zones=zones,
            has_hr_zones=has_hr_zones,
            location=raw.get("locationName"),
        )

    def _estimate_zones_from_hr(self, avg_hr: float, duration: float) -> list[float]:
        bounds = self.settings.hr_zone_bounds
        idx = 0
        for i in range(5):
            if avg_hr >= bounds[i]:
                idx = i
        weights = [0.05, 0.05, 0.05, 0.05, 0.05]
        weights[idx] = 0.70
        if idx > 0:
            weights[idx - 1] += 0.10
        if idx < 4:
            weights[idx + 1] += 0.10
        tot = sum(weights)
        return [round(duration * w / tot, 1) for w in weights]

    def _get_personal_bearer_token(self, force_refresh: bool = False) -> str:
        """Exchange GARMIN_PERSONAL_API_KEY for a 24h Bearer token, or use GARMIN_ACCESS_TOKEN."""
        if not self.settings.has_personal_api_key:
            return self.settings.garmin_access_token.strip()

        now = time.monotonic()
        # Tokens last ~24h; refresh proactively after 20h
        if (
            not force_refresh
            and self._personal_bearer_token
            and (now - self._personal_token_fetched_at) < 20 * 3600
        ):
            return self._personal_bearer_token

        base_url = (self.settings.garmin_api_url or "https://personal.connectapi.garmin.com").rstrip("/")
        token_url = f"{base_url}/personalapitoken-service/personal-api/personal-api-key/token"
        api_key = self.settings.garmin_personal_api_key.strip()

        with httpx.Client(timeout=15.0) as http:
            resp = http.post(token_url, headers={"Authorization": f"ApiKey {api_key}"})
            resp.raise_for_status()
            token = resp.text.strip().strip('"')
            if not token:
                raise RuntimeError("Garmin Personal API returned an empty Bearer token")

        self._personal_bearer_token = token
        self._personal_token_fetched_at = now
        return token

    def _personal_api_get(self, path: str, params: Optional[dict[str, Any]] = None) -> Any:
        base_url = (self.settings.garmin_api_url or "https://personal.connectapi.garmin.com").rstrip("/")
        url = f"{base_url}{path}"
        token = self._get_personal_bearer_token()
        with httpx.Client(timeout=15.0) as http:
            resp = http.get(
                url,
                headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
                params=params,
            )
            if resp.status_code == 401 and self.settings.has_personal_api_key:
                token = self._get_personal_bearer_token(force_refresh=True)
                resp = http.get(
                    url,
                    headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
                    params=params,
                )
            resp.raise_for_status()
            return resp.json()

    def _fetch_garmin_activities(self, weeks: int) -> list[ActivitySummary]:
        if self.settings.has_connect_credentials:
            client = self._ensure_garmin_client()
            end_d = date.today()
            start_d = end_d - timedelta(days=weeks * 7 + 14)
            raw_list = client.get_activities_by_date(start_d.isoformat(), end_d.isoformat())
            results = [self._normalize_garmin_summary(item, client=client) for item in (raw_list or [])]
            results.sort(key=lambda a: a.start_time, reverse=True)
            self.connected = True
            self.last_error = None
            self.last_synced_at = datetime.now().isoformat(timespec="seconds")
            return results

        if self.settings.has_personal_api_key or self.settings.has_rest_token:
            cutoff_date = date.today() - timedelta(days=weeks * 7 + 14)
            raw_items: list[dict[str, Any]] = []
            limit = 50
            for page in range(6):
                payload = self._personal_api_get(
                    "/activitylist-service/activities/search/activities",
                    params={"start": page * limit, "limit": limit},
                )
                batch = payload if isinstance(payload, list) else payload.get("activities", [])
                if not batch:
                    break
                raw_items.extend(batch)
                last_start = str(batch[-1].get("startTimeLocal") or batch[-1].get("startTimeGMT") or "")
                try:
                    last_d = datetime.fromisoformat(last_start.replace(" ", "T").replace("Z", "+00:00")).date()
                    if last_d < cutoff_date:
                        break
                except Exception:
                    pass
                if len(batch) < limit:
                    break

            results = [self._normalize_garmin_summary(item) for item in raw_items]
            results.sort(key=lambda a: a.start_time, reverse=True)
            self.connected = True
            self.last_error = None
            self.last_synced_at = datetime.now().isoformat(timespec="seconds")
            return results

        raise RuntimeError("Garmin credentials, Personal API Key, or access token are not configured in .env")

    def get_activities(
        self,
        weeks: int = 12,
        requested_source: str = "auto",
        force_refresh: bool = False,
    ) -> tuple[DataSource, list[ActivitySummary]]:
        target = self.resolve_source(requested_source)
        cache_key = f"{target}:{weeks}"
        now = time.monotonic()

        if not force_refresh and cache_key in self._activities_cache:
            ts, cached = self._activities_cache[cache_key]
            if now - ts < CACHE_TTL_SECONDS:
                return target, cached

        if target == "garmin":
            try:
                items = self._fetch_garmin_activities(weeks=max(weeks, 14))
                self._activities_cache[cache_key] = (now, items)
                return "garmin", items
            except Exception as exc:
                self.connected = False
                self.last_error = str(exc)
                logger.warning("Garmin fetch failed (%s): %s", requested_source, exc)
                if requested_source == "garmin" or self.settings.garmin_mode == "garmin":
                    raise
                # Automatic graceful fallback to demo when in auto mode
                target = "demo"

        demo_items = generate_demo_activities(
            max_hr=self.settings.athlete_max_hr,
            resting_hr=self.settings.athlete_resting_hr,
        )
        self.last_synced_at = self.last_synced_at or datetime.now().isoformat(timespec="seconds")
        self._activities_cache[f"demo:{weeks}"] = (now, demo_items)
        return "demo", demo_items

    def _downsample(self, items: list[Any], max_len: int = 220) -> list[Any]:
        if len(items) <= max_len:
            return items
        step = len(items) / max_len
        return [items[int(i * step)] for i in range(max_len)]

    def _fetch_garmin_detail(self, summary: ActivitySummary) -> ActivityDetail:
        raw_detail: dict[str, Any] = {}
        raw_splits: dict[str, Any] = {}

        if self.settings.has_connect_credentials:
            client = self._ensure_garmin_client()
            try:
                raw_detail = client.get_activity_details(summary.id) or {}
            except Exception as exc:
                logger.debug("Garmin details unavailable for %s: %s", summary.id, exc)
            try:
                raw_splits = client.get_activity_splits(summary.id) or {}
            except Exception as exc:
                logger.debug("Garmin splits unavailable for %s: %s", summary.id, exc)
        else:
            try:
                raw_detail = self._personal_api_get(f"/activity-service/activity/{summary.id}/details") or {}
            except Exception as exc:
                logger.debug("Personal API details unavailable for %s: %s", summary.id, exc)
            try:
                raw_splits = self._personal_api_get(f"/activity-service/activity/{summary.id}/splits") or {}
            except Exception as exc:
                logger.debug("Personal API splits unavailable for %s: %s", summary.id, exc)

        telemetry: list[TelemetryPoint] = []
        splits: list[LapSplit] = []
        route: list[RoutePoint] = []
        device_name = "Garmin Device"

        try:
            descriptors = raw_detail.get("metricDescriptors") or []
            idx_map = {d.get("key"): d.get("metricsIndex") for d in descriptors if isinstance(d, dict)}
            metrics_rows = raw_detail.get("activityDetailMetrics") or []

            start_ms: Optional[float] = None
            for row in self._downsample(metrics_rows, 220):
                vals = row.get("metrics") or []

                def _get(key: str) -> Optional[float]:
                    pos = idx_map.get(key)
                    if pos is None or pos >= len(vals):
                        return None
                    v = vals[pos]
                    return float(v) if v is not None else None

                ts = _get("directTimestamp")
                if ts is not None and start_ms is None:
                    start_ms = ts
                elapsed = _get("sumElapsedDuration")
                if elapsed is None and ts is not None and start_ms is not None:
                    elapsed = max(0.0, (ts - start_ms) / 1000.0)
                if elapsed is None:
                    elapsed = float(len(telemetry) * 5)

                dist_m = _get("sumDistance") or 0.0
                hr = _get("directHeartRate")
                spd = _get("directSpeed") or 0.0
                elev = _get("directElevation")
                cad = _get("directRunCadence") or _get("directBikeCadence")
                pace = round(1000.0 / spd, 1) if spd and spd > 0.4 else None

                telemetry.append(
                    TelemetryPoint(
                        elapsed_sec=round(elapsed, 1),
                        distance_m=round(dist_m, 1),
                        hr=int(round(hr)) if hr is not None else None,
                        speed_mps=round(spd, 2),
                        pace_sec_per_km=pace,
                        elevation_m=round(elev, 1) if elev is not None else None,
                        cadence=round(cad, 1) if cad is not None else None,
                    )
                )

            polyline = (raw_detail.get("geoPolylineDTO") or {}).get("polyline") or []
            for pt in self._downsample(polyline, 240):
                lat = pt.get("lat")
                lon = pt.get("lon")
                if lat is not None and lon is not None:
                    route.append(
                        RoutePoint(
                            lat=float(lat),
                            lon=float(lon),
                            hr=summary.avg_hr,
                            speed_mps=float(pt.get("speed") or summary.avg_speed_mps),
                        )
                    )
        except Exception as exc:
            logger.debug("Garmin detail parsing error for %s: %s", summary.id, exc)

        for idx, lap in enumerate(raw_splits.get("lapDTOs") or [], start=1):
            splits.append(
                LapSplit(
                    lap_number=idx,
                    distance_m=round(float(lap.get("distance") or 0.0), 1),
                    duration_seconds=round(float(lap.get("duration") or 0.0), 1),
                    avg_hr=int(round(lap["averageHR"])) if lap.get("averageHR") else None,
                    max_hr=int(round(lap["maxHR"])) if lap.get("maxHR") else None,
                    avg_speed_mps=round(float(lap.get("averageSpeed") or 0.0), 2),
                    elevation_gain_m=round(float(lap.get("elevationGain") or 0.0), 1),
                )
            )

        return ActivityDetail(
            **summary.model_dump(),
            device_name=device_name,
            telemetry=telemetry,
            splits=splits,
            route=route,
            hr_zone_bounds=self.settings.hr_zone_bounds,
        )

    def get_activity_detail(
        self,
        activity_id: str,
        requested_source: str = "auto",
    ) -> Optional[tuple[DataSource, ActivityDetail]]:
        source, activities = self.get_activities(weeks=14, requested_source=requested_source)
        summary = next((a for a in activities if a.id == activity_id), None)
        if summary is None:
            return None

        cache_key = f"{source}:{activity_id}"
        now = time.monotonic()
        if cache_key in self._detail_cache:
            ts, cached = self._detail_cache[cache_key]
            if now - ts < CACHE_TTL_SECONDS:
                return source, cached

        if source == "garmin" and (self.settings.has_connect_credentials or self.settings.has_personal_api_key or self.settings.has_rest_token):
            detail = self._fetch_garmin_detail(summary)
        else:
            detail = generate_demo_activity_detail(summary, max_hr=self.settings.athlete_max_hr)

        self._detail_cache[cache_key] = (now, detail)
        return source, detail
