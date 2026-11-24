export type SportType = "running" | "cycling" | "swimming" | "trail" | "strength" | "other";
export type DataSource = "garmin" | "demo";
export type SourceParam = "auto" | "garmin" | "demo";
export type ViewTab = "overview" | "activities" | "trends";
export type SortOption = "date_desc" | "duration_desc" | "distance_desc" | "load_desc" | "hr_desc";

export interface ZoneStat {
  zone: number;
  name: string;
  bpm_range: string;
  seconds: number;
  percentage: number;
}

export interface ActivitySummary {
  id: string;
  name: string;
  sport_type: SportType;
  start_time: string;
  duration_seconds: number;
  distance_meters: number;
  elevation_gain_m: number;
  avg_hr: number | null;
  max_hr: number | null;
  calories: number;
  avg_speed_mps: number;
  avg_cadence: number | null;
  avg_power: number | null;
  training_load: number;
  aerobic_te: number;
  anaerobic_te: number;
  zones: ZoneStat[];
  has_hr_zones: boolean;
  location: string | null;
}

export interface TelemetryPoint {
  elapsed_sec: number;
  distance_m: number;
  hr: number | null;
  speed_mps: number;
  pace_sec_per_km: number | null;
  elevation_m: number | null;
  cadence: number | null;
}

export interface LapSplit {
  lap_number: number;
  distance_m: number;
  duration_seconds: number;
  avg_hr: number | null;
  max_hr: number | null;
  avg_speed_mps: number;
  elevation_gain_m: number;
}

export interface RoutePoint {
  lat: number;
  lon: number;
  hr: number | null;
  speed_mps: number;
}

export interface ActivityDetail extends ActivitySummary {
  device_name: string;
  telemetry: TelemetryPoint[];
  splits: LapSplit[];
  route: RoutePoint[];
  hr_zone_bounds: number[];
}

export interface DailyBreakdown {
  date: string;
  day_label: string;
  total_seconds: number;
  distance_meters: number;
  training_load: number;
  by_zone_seconds: Record<string, number>;
  by_sport_seconds: Record<string, number>;
  activity_ids: string[];
}

export interface SportBreakdownItem {
  sport_type: SportType;
  label: string;
  seconds: number;
  distance_meters: number;
  count: number;
  percentage: number;
}

export interface WeeklySummaryResponse {
  week_start: string;
  week_end: string;
  source: DataSource;
  total_seconds: number;
  prev_week_seconds: number;
  seconds_delta_pct: number | null;
  total_distance_meters: number;
  prev_week_distance_meters: number;
  distance_delta_pct: number | null;
  total_elevation_m: number;
  total_calories: number;
  total_load: number;
  prev_week_load: number;
  load_delta_pct: number | null;
  activity_count: number;
  avg_hr: number | null;
  zones: ZoneStat[];
  polarity_label: string;
  polarity_description: string;
  daily: DailyBreakdown[];
  sport_breakdown: SportBreakdownItem[];
  activities: ActivitySummary[];
  weekly_goal_seconds: number;
}

export interface WeeklyTrendPoint {
  week_start: string;
  week_label: string;
  total_hours: number;
  rolling_4w_hours: number;
  distance_km: number;
  training_load: number;
  activity_count: number;
  z1_pct: number;
  z2_pct: number;
  z3_pct: number;
  z4_pct: number;
  z5_pct: number;
  z1_hours: number;
  z2_hours: number;
  z3_hours: number;
  z4_hours: number;
  z5_hours: number;
}

export interface FitnessCurvePoint {
  date: string;
  label: string;
  ctl: number;
  atl: number;
  form: number;
  daily_load: number;
}

export interface EfficiencyPoint {
  activity_id: string;
  date: string;
  label: string;
  name: string;
  sport_type: SportType;
  avg_hr: number;
  speed_kph: number;
  pace_sec_per_km: number | null;
  efficiency_factor: number;
}

export interface HeatmapDay {
  date: string;
  minutes: number;
  load: number;
  activity_count: number;
  level: 0 | 1 | 2 | 3 | 4;
  top_sport: SportType | null;
}

export interface TrendsResponse {
  weeks_count: number;
  source: DataSource;
  weekly_series: WeeklyTrendPoint[];
  fitness_curve: FitnessCurvePoint[];
  efficiency_series: EfficiencyPoint[];
  heatmap: HeatmapDay[];
}

export interface ActivitiesListResponse {
  source: DataSource;
  total_count: number;
  activities: ActivitySummary[];
}

export interface StatusResponse {
  mode: "auto" | "garmin" | "demo";
  effective_source: DataSource;
  garmin_configured: boolean;
  connected: boolean;
  last_synced_at: string | null;
  athlete_name: string;
  error: string | null;
  has_demo_fallback: boolean;
}

export interface SyncResponse {
  ok: boolean;
  source: DataSource;
  synced_at: string;
  activity_count: number;
  error: string | null;
}
