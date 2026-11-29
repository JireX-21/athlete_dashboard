import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RecoverySummaryResponse, TrendsResponse } from "../types";
import { ZONE_PALETTE } from "../utils";

interface TrendsViewProps {
  data: TrendsResponse | null;
  recovery: RecoverySummaryResponse | null;
  sportFilter: string;
  loading: boolean;
  weeks: number;
  onWeeksChange: (w: number) => void;
}

const HEATMAP_COLORS: Record<number, string> = {
  0: "bg-[#071326] border-sky-400/10",
  1: "bg-sky-900/70 border-sky-500/25",
  2: "bg-sky-600/75 border-sky-400/40",
  3: "bg-sky-400 border-sky-300/70 shadow-[0_0_10px_rgba(56,189,248,0.35)]",
  4: "bg-cyan-300 border-cyan-100 shadow-[0_0_14px_rgba(103,232,249,0.55)]",
};

export function TrendsView({ data, recovery, sportFilter, loading, weeks, onWeeksChange }: TrendsViewProps) {
  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse">
        <div className="glass-card rounded-2xl h-80" />
        <div className="glass-card rounded-2xl h-80" />
        <div className="glass-card rounded-2xl h-80" />
        <div className="glass-card rounded-2xl h-80" />
      </div>
    );
  }

  if (!data) return null;

  // Group 84 heatmap days into 12 columns of 7 days (Mon..Sun)
  const heatmapWeeks: typeof data.heatmap[] = [];
  for (let i = 0; i < data.heatmap.length; i += 7) {
    heatmapWeeks.push(data.heatmap.slice(i, i + 7));
  }

  const recoverySeries = (recovery?.days ?? []).map((d) => ({
    date: d.date,
    label: d.date.slice(5),
    hrv: d.hrv_last_night,
    hrvAvg: d.hrv_weekly_avg,
    rhr: d.resting_hr,
    sleepScore: d.sleep_score,
    sleepHours: d.sleep_seconds > 0 ? Number((d.sleep_seconds / 3600).toFixed(1)) : null,
  }));
  const baselineLow = recovery?.days.find((d) => d.hrv_baseline_low !== null)?.hrv_baseline_low ?? null;
  const baselineHigh = recovery?.days.find((d) => d.hrv_baseline_high !== null)?.hrv_baseline_high ?? null;

  return (
    <div className="space-y-6">
      {/* Range Selector Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Multi-Week Performance Trends</h2>
          <p className="text-xs text-sky-200/65">
            Volume trajectory, HR zone polarization shifts, recovery, and training consistency
          </p>
        </div>

        <div className="flex items-center rounded-xl bg-[#071326] p-1 border border-sky-400/20">
          {[4, 8, 12].map((w) => (
            <button
              key={w}
              onClick={() => onWeeksChange(w)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold font-mono transition-all cursor-pointer ${
                weeks === w
                  ? "bg-sky-500/25 text-white border border-sky-400/40 shadow-[0_0_14px_rgba(14,165,233,0.2)]"
                  : "text-sky-200/60 hover:text-white border border-transparent"
              }`}
            >
              {w}W
            </button>
          ))}
        </div>
      </div>

      {/* Row 1: Volume Trend + Zone Shift */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Volume + 4-week Rolling Avg */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl p-6"
        >
          <div className="mb-4">
            <h3 className="text-base font-bold text-white">Weekly Volume & 4W Rolling Average</h3>
            <p className="text-xs text-sky-200/60">Active hours per week vs smoothed trendline</p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.weekly_series} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="volBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#1D4ED8" stopOpacity={0.55} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,189,248,0.1)" vertical={false} />
                <XAxis dataKey="week_label" tick={{ fill: "#BAE6FD", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#7DD3FC", fontSize: 11 }} axisLine={false} tickLine={false} unit="h" />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload;
                    return (
                      <div className="rounded-xl bg-[#040B16]/95 border border-sky-400/35 p-3 text-xs shadow-xl font-mono">
                        <div className="font-bold text-white mb-1">Week of {row.week_label}</div>
                        <div className="text-sky-300">Volume: {row.total_hours} hrs</div>
                        <div className="text-cyan-300">4W Avg: {row.rolling_4w_hours} hrs</div>
                        <div className="text-sky-200/75 mt-1">
                          {row.distance_km} km • Load {row.training_load}
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="total_hours" name="Weekly Hours" fill="url(#volBarGrad)" radius={[6, 6, 0, 0]} />
                <Line
                  type="monotone"
                  dataKey="rolling_4w_hours"
                  name="4W Rolling Avg"
                  stroke="#67E8F9"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#67E8F9" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Zone Distribution Shift */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06 }}
          className="glass-card rounded-2xl p-6"
        >
          <div className="mb-4">
            <h3 className="text-base font-bold text-white">Intensity Zone Shift (100%)</h3>
            <p className="text-xs text-sky-200/60">Weekly Z1–Z5 proportion evolution</p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.weekly_series} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,189,248,0.1)" vertical={false} />
                <XAxis dataKey="week_label" tick={{ fill: "#BAE6FD", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  allowDataOverflow
                  tickFormatter={(v) => `${Math.round(Number(v))}%`}
                  tick={{ fill: "#7DD3FC", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload;
                    return (
                      <div className="rounded-xl bg-[#040B16]/95 border border-sky-400/35 p-3 text-xs shadow-xl font-mono space-y-1">
                        <div className="font-bold text-white mb-1">Week of {row.week_label}</div>
                        {[5, 4, 3, 2, 1].map((z) => (
                          <div key={z} className="flex justify-between gap-4">
                            <span style={{ color: ZONE_PALETTE[z].color }}>
                              Z{z} {ZONE_PALETTE[z].label}
                            </span>
                            <span className="text-white">{row[`z${z}_pct`]}%</span>
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
                {[1, 2, 3, 4, 5].map((z) => (
                  <Area
                    key={z}
                    type="monotone"
                    dataKey={`z${z}_pct`}
                    stackId="zones"
                    stroke={ZONE_PALETTE[z].color}
                    fill={ZONE_PALETTE[z].color}
                    fillOpacity={0.82}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Row 2: Aerobic Efficiency Trend (single-sport only) */}
      {sportFilter !== "all" && data.efficiency_series.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.14 }}
          className="glass-card rounded-2xl p-6"
        >
        <div className="mb-4">
          <h3 className="text-base font-bold text-white">Aerobic Efficiency Factor</h3>
          <p className="text-xs text-sky-200/60">
            Speed per heartbeat (higher indicates stronger aerobic fitness)
          </p>
        </div>

        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.efficiency_series} margin={{ top: 14, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,189,248,0.1)" vertical={false} />
              <XAxis dataKey="label" minTickGap={24} tick={{ fill: "#BAE6FD", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis domain={["dataMin - 0.15", "dataMax + 0.15"]} tickFormatter={(v) => Number(v).toFixed(1)} tick={{ fill: "#7DD3FC", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload;
                  return (
                    <div className="rounded-xl bg-[#040B16]/95 border border-sky-400/35 p-3 text-xs shadow-xl font-mono space-y-1">
                      <div className="font-sans font-bold text-white">{row.name}</div>
                      <div className="text-sky-200/70">{row.date}</div>
                      <div className="text-cyan-300">Efficiency: {row.efficiency_factor}</div>
                      <div className="text-sky-300">
                        {row.speed_kph} km/h @ {row.avg_hr} bpm
                      </div>
                    </div>
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="efficiency_factor"
                stroke="#38BDF8"
                strokeWidth={2.4}
                dot={{ r: 3.5, fill: "#0EA5E9", stroke: "#BAE6FD", strokeWidth: 1.5 }}
                activeDot={{ r: 6, fill: "#67E8F9" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.div>
      )}

      {/* Row 3: HRV & Sleep / Resting HR Recovery Trends */}
      {recoverySeries.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="glass-card rounded-2xl p-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">HRV vs Balanced Baseline</h3>
                <p className="text-xs text-sky-200/60">
                  Overnight HRV (ms) & 7d average against personal baseline band
                </p>
              </div>
              {recovery?.avg_hrv && (
                <span className="rounded-lg bg-cyan-400/15 border border-cyan-400/30 px-2.5 py-1 text-xs font-mono font-bold text-cyan-200">
                  Avg {recovery.avg_hrv} ms
                </span>
              )}
            </div>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={recoverySeries} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,189,248,0.1)" vertical={false} />
                  <XAxis dataKey="label" minTickGap={22} tick={{ fill: "#BAE6FD", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={["auto", "auto"]} tick={{ fill: "#7DD3FC", fontSize: 11 }} axisLine={false} tickLine={false} />
                  {baselineLow !== null && baselineHigh !== null && (
                    <ReferenceArea y1={baselineLow} y2={baselineHigh} fill="#22D3EE" fillOpacity={0.1} />
                  )}
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="rounded-xl bg-[#040B16]/95 border border-sky-400/35 p-3 text-xs shadow-xl font-mono space-y-1">
                          <div className="font-bold text-white">{row.date}</div>
                          {row.hrv !== null && <div className="text-cyan-300">Nightly HRV: {row.hrv} ms</div>}
                          {row.hrvAvg !== null && <div className="text-sky-300">7d Avg: {row.hrvAvg} ms</div>}
                        </div>
                      );
                    }}
                  />
                  <Line type="monotone" dataKey="hrv" stroke="#22D3EE" strokeWidth={2.2} connectNulls dot={{ r: 2.5, fill: "#22D3EE" }} />
                  <Line type="monotone" dataKey="hrvAvg" stroke="#38BDF8" strokeWidth={2} strokeDasharray="4 3" connectNulls dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22 }}
            className="glass-card rounded-2xl p-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">Sleep Score & Resting HR</h3>
                <p className="text-xs text-sky-200/60">Nightly sleep quality vs resting heart rate (bpm)</p>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono">
                {recovery?.avg_sleep_score && (
                  <span className="rounded-lg bg-sky-500/15 border border-sky-400/30 px-2 py-1 text-sky-200">
                    Sleep {recovery.avg_sleep_score}
                  </span>
                )}
                {recovery?.avg_resting_hr && (
                  <span className="rounded-lg bg-indigo-500/15 border border-indigo-400/30 px-2 py-1 text-indigo-200">
                    RHR {recovery.avg_resting_hr} bpm
                  </span>
                )}
              </div>
            </div>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={recoverySeries} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="sleepScoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,189,248,0.1)" vertical={false} />
                  <XAxis dataKey="label" minTickGap={22} tick={{ fill: "#BAE6FD", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="score" domain={[40, 100]} tick={{ fill: "#7DD3FC", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="rhr" orientation="right" domain={["dataMin - 4", "dataMax + 4"]} hide />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="rounded-xl bg-[#040B16]/95 border border-sky-400/35 p-3 text-xs shadow-xl font-mono space-y-1">
                          <div className="font-bold text-white">{row.date}</div>
                          {row.sleepScore !== null && (
                            <div className="text-sky-300">Sleep Score: {row.sleepScore} ({row.sleepHours ?? "—"}h)</div>
                          )}
                          {row.rhr !== null && <div className="text-indigo-300">Resting HR: {row.rhr} bpm</div>}
                        </div>
                      );
                    }}
                  />
                  <Area yAxisId="score" type="monotone" dataKey="sleepScore" stroke="#38BDF8" strokeWidth={2.2} fill="url(#sleepScoreGrad)" connectNulls dot={false} />
                  <Line yAxisId="rhr" type="monotone" dataKey="rhr" stroke="#818CF8" strokeWidth={2.2} connectNulls dot={{ r: 2.5, fill: "#818CF8" }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </motion.div>
        </div>
      )}

      {/* Row 4: 12-Week Calendar Intensity Heatmap */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.22 }}
        className="glass-card rounded-2xl p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-white">12-Week Training Consistency Matrix</h3>
            <p className="text-xs text-sky-200/60">
              84-day daily duration intensity (Mon–Sun columns)
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-sky-200/70">
            <span>Rest</span>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <span
                key={lvl}
                className={`h-3.5 w-3.5 rounded border ${HEATMAP_COLORS[lvl]}`}
              />
            ))}
            <span>Peak</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[680px]">
            {/* Column date headers aligned with the 12 week columns */}
            <div className="flex gap-2 mb-2">
              <div className="w-8 shrink-0" />
              <div className="grid grid-cols-12 gap-2 flex-1">
                {heatmapWeeks.map((weekCol, wIdx) => {
                  const firstDay = weekCol[0]?.date;
                  const colLabel = firstDay
                    ? new Date(`${firstDay}T00:00:00`).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })
                    : "";
                  return (
                    <div
                      key={`hdr-${wIdx}`}
                      className="text-center text-[10px] font-mono text-sky-200/60 truncate"
                      title={firstDay ? `Week of ${firstDay}` : undefined}
                    >
                      {colLabel}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2">
              <div className="w-8 shrink-0 flex flex-col justify-between py-1 text-[10px] font-mono text-sky-200/55">
                <span>Mon</span>
                <span>Wed</span>
                <span>Fri</span>
                <span>Sun</span>
              </div>
              <div className="grid grid-cols-12 gap-2 flex-1">
                {heatmapWeeks.map((weekCol, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-2">
                    {weekCol.map((day) => (
                      <div
                        key={day.date}
                        title={`${day.date}: ${day.minutes}m (${day.activity_count} session${day.activity_count === 1 ? "" : "s"}, Load ${day.load})`}
                        className={`h-6 w-full rounded-md border transition-transform hover:scale-110 ${HEATMAP_COLORS[day.level]}`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
