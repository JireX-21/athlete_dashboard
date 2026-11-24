import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Flame, HeartPulse, Route, Timer } from "lucide-react";
import type { WeeklySummaryResponse } from "../types";
import { formatDuration } from "../utils";

interface KpiStripProps {
  data: WeeklySummaryResponse;
}

function DeltaBadge({ value }: { value: number | null }) {
  if (value === null || Number.isNaN(value)) {
    return (
      <span className="inline-flex items-center rounded-md bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300/70 border border-sky-400/15">
        Baseline
      </span>
    );
  }
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 text-[11px] font-semibold font-mono tabular-nums border ${
        positive
          ? "bg-cyan-400/15 text-cyan-300 border-cyan-400/30"
          : "bg-indigo-500/15 text-indigo-200 border-indigo-400/25"
      }`}
    >
      {positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {positive ? "+" : ""}
      {value.toFixed(1)}% vs last wk
    </span>
  );
}

export function KpiStrip({ data }: KpiStripProps) {
  const goalPct = Math.min(
    100,
    Math.round((data.total_seconds / Math.max(1, data.weekly_goal_seconds)) * 100)
  );
  const maxDaily = Math.max(1, ...data.daily.map((d) => d.total_seconds));

  const highIntensityPct =
    (data.zones.find((z) => z.zone === 4)?.percentage ?? 0) +
    (data.zones.find((z) => z.zone === 5)?.percentage ?? 0);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* Card 1: Total Active Time + Weekly Goal Progress + Mini Sparkline */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-200/60 flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5 text-sky-400" />
              Total Active Time
            </span>
            <div className="mt-2 text-3xl font-extrabold font-mono tabular-nums tracking-tight text-white">
              {formatDuration(data.total_seconds, true)}
            </div>
          </div>

          {/* Goal Ring */}
          <div className="relative flex h-12 w-12 items-center justify-center">
            <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44">
              <circle
                cx="22"
                cy="22"
                r="17"
                fill="none"
                stroke="rgba(56,189,248,0.14)"
                strokeWidth="4"
              />
              <motion.circle
                cx="22"
                cy="22"
                r="17"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 17}
                initial={{ strokeDashoffset: 2 * Math.PI * 17 }}
                animate={{
                  strokeDashoffset: 2 * Math.PI * 17 * (1 - goalPct / 100),
                }}
                transition={{ duration: 0.9, ease: "easeOut" }}
              />
            </svg>
            <span className="absolute text-[10px] font-bold font-mono text-sky-200">
              {goalPct}%
            </span>
          </div>
        </div>

        {/* Mini daily spark bars */}
        <div className="mt-4 flex items-end justify-between gap-2">
          <DeltaBadge value={data.seconds_delta_pct} />
          <div className="flex items-end gap-1 h-6" title="Daily activity distribution">
            {data.daily.map((d) => {
              const hPct = Math.max(12, Math.round((d.total_seconds / maxDaily) * 100));
              return (
                <div
                  key={d.date}
                  style={{ height: `${d.total_seconds > 0 ? hPct : 10}%` }}
                  className={`w-1.5 rounded-full transition-all ${
                    d.total_seconds > 0 ? "bg-sky-400" : "bg-sky-400/15"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Card 2: Distance & Elevation */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.05 }}
        className="glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-200/60 flex items-center gap-1.5">
              <Route className="w-3.5 h-3.5 text-sky-400" />
              Total Distance
            </span>
            <div className="mt-2 text-3xl font-extrabold font-mono tabular-nums tracking-tight text-white">
              {(data.total_distance_meters / 1000).toFixed(1)}
              <span className="ml-1 text-base font-semibold text-sky-300/80">km</span>
            </div>
          </div>
          <div className="rounded-xl bg-sky-500/10 px-2.5 py-1.5 text-right border border-sky-400/15">
            <span className="block text-[10px] uppercase tracking-wider text-sky-200/55">
              Elevation
            </span>
            <span className="font-mono text-xs font-bold text-sky-200 tabular-nums">
              +{Math.round(data.total_elevation_m)} m
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <DeltaBadge value={data.distance_delta_pct} />
          <span className="text-xs font-mono text-sky-200/70">
            {data.activity_count} session{data.activity_count === 1 ? "" : "s"}
          </span>
        </div>
      </motion.div>

      {/* Card 3: Training Load & Calories */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.1 }}
        className="glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-200/60 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-blue-400" />
              Training Load
            </span>
            <div className="mt-2 text-3xl font-extrabold font-mono tabular-nums tracking-tight text-white">
              {Math.round(data.total_load)}
              <span className="ml-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300/80">
                load pts
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-blue-500/15 px-2.5 py-1.5 text-right border border-blue-400/20">
            <span className="block text-[10px] uppercase tracking-wider text-sky-200/55">
              Burned
            </span>
            <span className="font-mono text-xs font-bold text-sky-100 tabular-nums">
              {data.total_calories.toLocaleString()} kcal
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <DeltaBadge value={data.load_delta_pct} />
          <span className="text-xs text-sky-200/65 font-medium truncate">
            {data.polarity_label}
          </span>
        </div>
      </motion.div>

      {/* Card 4: Avg Heart Rate & High-Intensity Share */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.15 }}
        className="glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-200/60 flex items-center gap-1.5">
              <HeartPulse className="w-3.5 h-3.5 text-indigo-400" />
              Weighted Avg HR
            </span>
            <div className="mt-2 text-3xl font-extrabold font-mono tabular-nums tracking-tight text-white">
              {data.avg_hr ?? "—"}
              {data.avg_hr && (
                <span className="ml-1 text-base font-semibold text-sky-300/80">bpm</span>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-indigo-500/15 px-2.5 py-1.5 text-right border border-indigo-400/25">
            <span className="block text-[10px] uppercase tracking-wider text-indigo-200/70">
              Z4–Z5 Peak
            </span>
            <span className="font-mono text-xs font-bold text-indigo-200 tabular-nums">
              {highIntensityPct.toFixed(1)}%
            </span>
          </div>
        </div>

        {/* Mini 5-zone color ribbon */}
        <div className="mt-4">
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-sky-950/90 p-[1px]">
            {data.zones.map((z) => {
              const colors = ["#BAE6FD", "#38BDF8", "#0EA5E9", "#2563EB", "#6366F1"];
              if (z.percentage <= 0) return null;
              return (
                <div
                  key={z.zone}
                  style={{
                    width: `${z.percentage}%`,
                    backgroundColor: colors[z.zone - 1],
                  }}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-all"
                  title={`Z${z.zone} ${z.name}: ${z.percentage}%`}
                />
              );
            })}
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] font-mono text-sky-200/55">
            <span>Z1–Z2 Base</span>
            <span>Z3 Tempo</span>
            <span>Z4–Z5 Peak</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
