import { motion } from "framer-motion";
import { Calendar, Flame, Gauge, HeartPulse, MapPin, Mountain, Timer, Watch } from "lucide-react";
import type { ActivityDetail as ActivityDetailType } from "../types";
import {
  SPORT_META,
  ZONE_PALETTE,
  formatDistance,
  formatDuration,
  formatPaceOrSpeed,
} from "../utils";
import { RouteCanvas } from "./RouteCanvas";
import { SportIcon } from "./SportIcon";
import { TelemetryChart } from "./TelemetryChart";

interface ActivityDetailProps {
  detail: ActivityDetailType | null;
  loading: boolean;
}

function RadialGauge({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  const pct = Math.min(1, Math.max(0, value / 5.0));
  const r = 24;
  const circ = 2 * Math.PI * r;
  return (
    <div className="flex flex-col items-center rounded-xl bg-[#071326]/85 border border-sky-400/15 px-3 py-2.5">
      <div className="relative flex h-14 w-14 items-center justify-center">
        <svg className="h-14 w-14 -rotate-90" viewBox="0 0 60 60">
          <circle cx="30" cy="30" r={r} fill="none" stroke="rgba(56,189,248,0.12)" strokeWidth="5" />
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - pct)}
          />
        </svg>
        <span className="absolute font-mono text-sm font-extrabold text-white">
          {value.toFixed(1)}
        </span>
      </div>
      <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-sky-200/70">
        {label}
      </span>
    </div>
  );
}

export function ActivityDetail({ detail, loading }: ActivityDetailProps) {
  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-8 space-y-5 animate-pulse">
        <div className="h-8 w-64 rounded-lg bg-sky-500/15" />
        <div className="grid grid-cols-3 gap-4">
          <div className="h-20 rounded-xl bg-sky-500/10" />
          <div className="h-20 rounded-xl bg-sky-500/10" />
          <div className="h-20 rounded-xl bg-sky-500/10" />
        </div>
        <div className="h-64 rounded-xl bg-sky-500/10" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="glass-card rounded-2xl p-12 text-center text-sm text-sky-200/70">
        Select an activity from the list to inspect its complete breakdown.
      </div>
    );
  }

  const meta = SPORT_META[detail.sport_type];
  const dateStr = new Date(detail.start_time).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const maxSplitSpeed = Math.max(0.1, ...detail.splits.map((s) => s.avg_speed_mps));

  return (
    <motion.div
      key={detail.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-5"
    >
      {/* Hero Banner */}
      <div className="glass-card rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-sky-400/25"
              style={{ backgroundColor: `${meta.color}22`, color: meta.color }}
            >
              <SportIcon sport={detail.sport_type} className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.pillBg}`}
                >
                  {meta.label}
                </span>
                <span className="flex items-center gap-1 text-xs text-sky-200/70">
                  <Calendar className="w-3.5 h-3.5" />
                  {dateStr}
                </span>
                {detail.location && (
                  <span className="flex items-center gap-1 text-xs text-sky-200/70">
                    <MapPin className="w-3.5 h-3.5" />
                    {detail.location}
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                {detail.name}
              </h2>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-sky-200/55">
                <Watch className="w-3.5 h-3.5" />
                <span>{detail.device_name}</span>
              </div>
            </div>
          </div>

          {/* Aerobic / Anaerobic TE */}
          <div className="flex items-center gap-3">
            <RadialGauge label="Aerobic TE" value={detail.aerobic_te} color="#38BDF8" />
            <RadialGauge label="Anaerobic TE" value={detail.anaerobic_te} color="#6366F1" />
          </div>
        </div>

        {/* 6-Stat Telemetry Grid */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Duration", val: formatDuration(detail.duration_seconds), icon: Timer },
            { label: "Distance", val: formatDistance(detail.distance_meters), icon: Gauge },
            {
              label: detail.sport_type === "cycling" ? "Avg Speed" : "Avg Pace",
              val: formatPaceOrSpeed(detail.avg_speed_mps, detail.sport_type),
              icon: Gauge,
            },
            {
              label: "Avg / Max HR",
              val: detail.avg_hr ? `${detail.avg_hr} / ${detail.max_hr ?? "—"}` : "—",
              icon: HeartPulse,
            },
            {
              label: "Elev Gain",
              val: detail.elevation_gain_m > 0 ? `+${Math.round(detail.elevation_gain_m)} m` : "—",
              icon: Mountain,
            },
            {
              label: "Load / Cals",
              val: `${Math.round(detail.training_load)} / ${detail.calories} kcal`,
              icon: Flame,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-[#071326]/75 border border-sky-400/12 px-3.5 py-2.5"
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-200/55 flex items-center gap-1">
                <stat.icon className="w-3 h-3 text-sky-400" />
                {stat.label}
              </span>
              <div className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                {stat.val}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Route + Activity HR Zones */}
      <div
        className={`grid grid-cols-1 ${
          detail.route.length >= 2 ? "lg:grid-cols-12" : ""
        } gap-5`}
      >
        {detail.route.length >= 2 && (
          <div className="lg:col-span-5">
            <RouteCanvas route={detail.route} hrZoneBounds={detail.hr_zone_bounds} />
          </div>
        )}

        <div className={`${detail.route.length >= 2 ? "lg:col-span-7" : ""} rounded-2xl bg-[#071326]/75 border border-sky-400/15 p-5`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-200/80">
              Workout Heart Rate Zone Breakdown
            </h3>
            <span className="text-[11px] font-mono text-sky-300/75">
              {detail.has_hr_zones ? "Sensor Zone Telemetry" : "HR Estimated"}
            </span>
          </div>

          <div className="space-y-2.5">
            {detail.zones.map((z) => {
              const palette = ZONE_PALETTE[z.zone];
              return (
                <div key={z.zone} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: palette.color }}
                      />
                      <span className="font-mono font-bold text-sky-100">Z{z.zone}</span>
                      <span className="text-white font-medium">{z.name}</span>
                      <span className="text-[11px] font-mono text-sky-200/50">{z.bpm_range}</span>
                    </div>
                    <div className="font-mono tabular-nums text-sky-100">
                      <span>{formatDuration(z.seconds)}</span>
                      <span className="ml-2 font-bold text-sky-300">{z.percentage}%</span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-sky-950/90 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${z.percentage}%`,
                        backgroundColor: palette.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Synchronized Telemetry Stream */}
      <TelemetryChart
        telemetry={detail.telemetry}
        hrZoneBounds={detail.hr_zone_bounds}
        sport={detail.sport_type}
      />

      {/* Lap Splits Table */}
      {detail.splits.length > 0 && (
        <div className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white mb-3">Lap Splits</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-sky-400/15 text-[11px] uppercase tracking-wider text-sky-200/55">
                  <th className="py-2 pr-4">Lap</th>
                  <th className="py-2 pr-4">Distance</th>
                  <th className="py-2 pr-4">Duration</th>
                  <th className="py-2 pr-4">Pace / Speed</th>
                  <th className="py-2 pr-4">Avg HR</th>
                  <th className="py-2">Elev</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10 font-mono tabular-nums">
                {detail.splits.map((lap) => {
                  const barPct = Math.round((lap.avg_speed_mps / maxSplitSpeed) * 100);
                  return (
                    <tr key={lap.lap_number} className="hover:bg-sky-500/10 transition-colors">
                      <td className="py-2.5 pr-4 font-bold text-sky-300">#{lap.lap_number}</td>
                      <td className="py-2.5 pr-4 text-sky-100">{formatDistance(lap.distance_m)}</td>
                      <td className="py-2.5 pr-4 text-sky-100">
                        {formatDuration(lap.duration_seconds)}
                      </td>
                      <td className="py-2.5 pr-4">
                        <div className="flex items-center gap-2.5">
                          <span className="text-white font-semibold w-24">
                            {formatPaceOrSpeed(lap.avg_speed_mps, detail.sport_type)}
                          </span>
                          <div className="hidden sm:block h-1.5 w-24 rounded-full bg-sky-950 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-500"
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-4 text-sky-200">
                        {lap.avg_hr ? `${lap.avg_hr} bpm` : "—"}
                      </td>
                      <td className="py-2.5 text-sky-200/75">
                        {lap.elevation_gain_m > 0 ? `+${Math.round(lap.elevation_gain_m)} m` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
}
