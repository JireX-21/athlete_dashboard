import { motion } from "framer-motion";
import { Activity, BatteryCharging, HeartPulse, Moon } from "lucide-react";
import { useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RecoverySummaryResponse } from "../types";
import { formatDuration } from "../utils";

interface RecoveryCardProps {
  data: RecoverySummaryResponse | null;
}

export function RecoveryCard({ data }: RecoveryCardProps) {
  const [chartMode, setChartMode] = useState<"hrv_rhr" | "sleep">("hrv_rhr");

  if (!data) return null;

  const latest = data.latest;
  const score = latest?.sleep_score ?? data.avg_sleep_score ?? 0;
  const radius = 30;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - Math.min(100, Math.max(0, score)) / 100);

  const stageTotal = Math.max(
    1,
    (latest?.deep_seconds ?? 0) +
      (latest?.light_seconds ?? 0) +
      (latest?.rem_seconds ?? 0) +
      (latest?.awake_seconds ?? 0)
  );

  const stages = [
    { label: "Deep", sec: latest?.deep_seconds ?? 0, color: "#2563EB" },
    { label: "REM", sec: latest?.rem_seconds ?? 0, color: "#6366F1" },
    { label: "Light", sec: latest?.light_seconds ?? 0, color: "#38BDF8" },
    { label: "Awake", sec: latest?.awake_seconds ?? 0, color: "#BAE6FD" },
  ];

  const chartData = data.days.map((d) => ({
    day: d.day_label,
    date: d.date,
    sleepScore: d.sleep_score,
    sleepHours: d.sleep_seconds > 0 ? Number((d.sleep_seconds / 3600).toFixed(1)) : null,
    rhr: d.resting_hr,
    hrv: d.hrv_last_night,
    hrvAvg: d.hrv_weekly_avg,
  }));

  const hrvBadgeStyle =
    latest?.hrv_status === "BALANCED"
      ? "bg-cyan-400/15 text-cyan-300 border-cyan-400/30"
      : "bg-indigo-500/15 text-indigo-200 border-indigo-400/30";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.25 }}
      className="glass-card rounded-2xl p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Moon className="w-4 h-4 text-sky-400" />
            Sleep, Resting HR & HRV Recovery
          </h2>
          <p className="mt-0.5 text-xs text-sky-200/65">
            {latest
              ? `Latest night (${latest.date}) & weekly physiological readiness`
              : "Weekly physiological readiness"}
          </p>
        </div>

        <div className="flex items-center rounded-xl bg-[#071326] p-1 border border-sky-400/15">
          <button
            onClick={() => setChartMode("hrv_rhr")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
              chartMode === "hrv_rhr"
                ? "bg-sky-500/25 text-white border border-sky-400/35"
                : "text-sky-200/60 hover:text-white border border-transparent"
            }`}
          >
            HRV & RHR
          </button>
          <button
            onClick={() => setChartMode("sleep")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
              chartMode === "sleep"
                ? "bg-sky-500/25 text-white border border-sky-400/35"
                : "text-sky-200/60 hover:text-white border border-transparent"
            }`}
          >
            Sleep Score
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Latest Sleep Score + Stages + RHR + HRV cards */}
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Sleep Score & Stages */}
          <div className="sm:col-span-2 rounded-xl bg-[#071326]/75 border border-sky-400/15 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                  <svg className="h-20 w-20 -rotate-90" viewBox="0 0 76 76">
                    <circle
                      cx="38"
                      cy="38"
                      r={radius}
                      fill="none"
                      stroke="rgba(56,189,248,0.14)"
                      strokeWidth="6"
                    />
                    <motion.circle
                      cx="38"
                      cy="38"
                      r={radius}
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      initial={{ strokeDashoffset: circ }}
                      animate={{ strokeDashoffset: dashOffset }}
                      transition={{ duration: 0.85, ease: "easeOut" }}
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center">
                    <span className="font-mono text-xl font-extrabold text-white">
                      {latest?.sleep_score ?? "—"}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-sky-300/75">
                      Score
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">
                      {latest?.sleep_seconds ? formatDuration(latest.sleep_seconds, true) : "—"}
                    </span>
                    {latest?.sleep_qualifier && (
                      <span className="rounded-md bg-sky-500/15 border border-sky-400/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-200">
                        {latest.sleep_qualifier}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-sky-200/65 font-mono">
                    Wk Avg: {data.avg_sleep_score ?? "—"} score •{" "}
                    {data.avg_sleep_seconds ? formatDuration(data.avg_sleep_seconds, true) : "—"}
                  </div>
                  {latest?.body_battery_charged !== null && latest?.body_battery_charged !== undefined && (
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-cyan-300 font-mono">
                      <BatteryCharging className="w-3.5 h-3.5" />
                      +{latest.body_battery_charged} Body Battery
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Sleep Stage Bar */}
            {latest && latest.sleep_seconds > 0 && (
              <div className="mt-3.5">
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-sky-950">
                  {stages.map((st) =>
                    st.sec > 0 ? (
                      <div
                        key={st.label}
                        style={{
                          width: `${(st.sec / stageTotal) * 100}%`,
                          backgroundColor: st.color,
                        }}
                        title={`${st.label}: ${formatDuration(st.sec, true)}`}
                      />
                    ) : null
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-sky-200/75">
                  {stages.map((st) => (
                    <span key={st.label} className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: st.color }} />
                      {st.label} {formatDuration(st.sec, true)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Resting HR Card */}
          <div className="rounded-xl bg-[#071326]/75 border border-sky-400/15 p-4 flex flex-col justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-200/60 flex items-center gap-1.5">
              <HeartPulse className="w-3.5 h-3.5 text-sky-400" />
              Resting Heart Rate
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold font-mono tabular-nums text-white">
                {latest?.resting_hr ?? data.avg_resting_hr ?? "—"}
              </span>
              <span className="text-xs font-semibold text-sky-300/80">bpm</span>
            </div>
            <div className="mt-2 text-[11px] font-mono text-sky-200/60">
              7d Avg: {data.avg_resting_hr ? `${data.avg_resting_hr} bpm` : "—"}
            </div>
          </div>

          {/* Overnight HRV Card */}
          <div className="rounded-xl bg-[#071326]/75 border border-sky-400/15 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-200/60 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-cyan-400" />
                Overnight HRV
              </span>
              {latest?.hrv_status && (
                <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${hrvBadgeStyle}`}>
                  {latest.hrv_status}
                </span>
              )}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold font-mono tabular-nums text-white">
                {latest?.hrv_last_night ?? data.avg_hrv ?? "—"}
              </span>
              <span className="text-xs font-semibold text-cyan-300/80">ms</span>
            </div>
            <div className="mt-2 text-[11px] font-mono text-sky-200/60">
              {latest?.hrv_baseline_low && latest?.hrv_baseline_high
                ? `Baseline: ${latest.hrv_baseline_low}–${latest.hrv_baseline_high} ms`
                : `Wk Avg: ${data.avg_hrv ?? "—"} ms`}
            </div>
          </div>
        </div>

        {/* Right: 7-Day Recovery Chart */}
        <div className="lg:col-span-6 h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="recAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,189,248,0.1)" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: "#BAE6FD", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis
                yAxisId="left"
                domain={chartMode === "sleep" ? [0, 100] : ["auto", "auto"]}
                tick={{ fill: "#7DD3FC", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis yAxisId="right" orientation="right" domain={["auto", "auto"]} hide />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload;
                  return (
                    <div className="rounded-xl bg-[#040B16]/95 border border-sky-400/35 p-3 text-xs shadow-xl font-mono space-y-1">
                      <div className="font-bold text-white">{row.day} • {row.date}</div>
                      {row.hrv !== null && <div className="text-cyan-300">HRV: {row.hrv} ms</div>}
                      {row.rhr !== null && <div className="text-sky-300">Resting HR: {row.rhr} bpm</div>}
                      {row.sleepScore !== null && (
                        <div className="text-blue-300">
                          Sleep: {row.sleepScore} ({row.sleepHours ?? "—"}h)
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              {chartMode === "hrv_rhr" ? (
                <>
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="hrv"
                    name="HRV (ms)"
                    stroke="#22D3EE"
                    strokeWidth={2.4}
                    fill="url(#recAreaGrad)"
                    connectNulls
                    dot={{ r: 3.5, fill: "#22D3EE" }}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="rhr"
                    name="RHR (bpm)"
                    stroke="#6366F1"
                    strokeWidth={2.2}
                    connectNulls
                    dot={{ r: 3.5, fill: "#6366F1" }}
                  />
                </>
              ) : (
                <>
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="sleepScore"
                    name="Sleep Score"
                    stroke="#38BDF8"
                    strokeWidth={2.4}
                    fill="url(#recAreaGrad)"
                    connectNulls
                    dot={{ r: 3.5, fill: "#38BDF8" }}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="sleepHours"
                    name="Hours"
                    stroke="#BAE6FD"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    connectNulls
                    dot={{ r: 3, fill: "#BAE6FD" }}
                  />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </motion.div>
  );
}
