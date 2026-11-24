import { motion } from "framer-motion";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailyBreakdown } from "../types";
import { SPORT_META, ZONE_PALETTE, formatDuration } from "../utils";

interface DailyVolumeChartProps {
  daily: DailyBreakdown[];
  hoveredZone: number | null;
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}

const SPORT_STACK_KEYS = [
  { key: "running", label: "Running", color: SPORT_META.running.color },
  { key: "cycling", label: "Cycling", color: SPORT_META.cycling.color },
  { key: "trail", label: "Trail", color: SPORT_META.trail.color },
  { key: "swimming", label: "Swimming", color: SPORT_META.swimming.color },
  { key: "strength", label: "Strength", color: SPORT_META.strength.color },
  { key: "other", label: "Other", color: SPORT_META.other.color },
];

export function DailyVolumeChart({
  daily,
  hoveredZone,
  selectedDate,
  onSelectDate,
}: DailyVolumeChartProps) {
  const [stackBy, setStackBy] = useState<"zone" | "sport">("zone");

  const chartData = daily.map((d) => ({
    date: d.date,
    day: d.day_label,
    totalMin: Math.round(d.total_seconds / 60),
    load: d.training_load,
    distanceKm: Number((d.distance_meters / 1000).toFixed(1)),
    z1: Number(((d.by_zone_seconds.z1 ?? 0) / 60).toFixed(1)),
    z2: Number(((d.by_zone_seconds.z2 ?? 0) / 60).toFixed(1)),
    z3: Number(((d.by_zone_seconds.z3 ?? 0) / 60).toFixed(1)),
    z4: Number(((d.by_zone_seconds.z4 ?? 0) / 60).toFixed(1)),
    z5: Number(((d.by_zone_seconds.z5 ?? 0) / 60).toFixed(1)),
    running: Number(((d.by_sport_seconds.running ?? 0) / 60).toFixed(1)),
    cycling: Number(((d.by_sport_seconds.cycling ?? 0) / 60).toFixed(1)),
    trail: Number(((d.by_sport_seconds.trail ?? 0) / 60).toFixed(1)),
    swimming: Number(((d.by_sport_seconds.swimming ?? 0) / 60).toFixed(1)),
    strength: Number(((d.by_sport_seconds.strength ?? 0) / 60).toFixed(1)),
    other: Number(((d.by_sport_seconds.other ?? 0) / 60).toFixed(1)),
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.14 }}
      className="glass-card rounded-2xl p-6 flex flex-col justify-between h-full"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">Daily Activity Breakdown</h2>
          <p className="mt-1 text-xs text-sky-200/65">
            Click a day to filter sessions below • Hover zones to spotlight
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedDate && (
            <button
              onClick={() => onSelectDate(null)}
              className="rounded-lg bg-sky-500/15 border border-sky-400/30 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/25 cursor-pointer"
            >
              Clear Day
            </button>
          )}
          <div className="flex items-center rounded-xl bg-[#071326] p-1 border border-sky-400/15">
            <button
              onClick={() => setStackBy("zone")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                stackBy === "zone"
                  ? "bg-sky-500/25 text-white border border-sky-400/35"
                  : "text-sky-200/60 hover:text-white border border-transparent"
              }`}
            >
              By Zone
            </button>
            <button
              onClick={() => setStackBy("sport")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                stackBy === "sport"
                  ? "bg-sky-500/25 text-white border border-sky-400/35"
                  : "text-sky-200/60 hover:text-white border border-transparent"
              }`}
            >
              By Sport
            </button>
          </div>
        </div>
      </div>

      <div className="mt-4 h-[270px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
            onClick={(state) => {
              const clickedDate = state?.activePayload?.[0]?.payload?.date as string | undefined;
              if (clickedDate) {
                onSelectDate(selectedDate === clickedDate ? null : clickedDate);
              }
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(56, 189, 248, 0.1)" vertical={false} />
            <XAxis
              dataKey="day"
              tick={{ fill: "#BAE6FD", fontSize: 12 }}
              axisLine={{ stroke: "rgba(56, 189, 248, 0.18)" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: "#7DD3FC", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              unit="m"
            />
            <Tooltip
              cursor={{ fill: "rgba(56, 189, 248, 0.08)" }}
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const row = payload[0].payload;
                return (
                  <div className="rounded-xl bg-[#071326]/95 border border-sky-400/35 p-3 shadow-xl text-xs backdrop-blur-md min-w-[170px]">
                    <div className="flex items-center justify-between font-bold text-white border-b border-sky-400/15 pb-1.5 mb-2">
                      <span>{row.day} • {row.date}</span>
                      <span className="font-mono text-sky-300">
                        {formatDuration(row.totalMin * 60, true)}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {payload
                        .filter((p) => Number(p.value) > 0)
                        .reverse()
                        .map((entry) => (
                          <div key={String(entry.dataKey)} className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-sky-100">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: entry.color }}
                              />
                              {entry.name}
                            </span>
                            <span className="font-mono font-semibold text-white">
                              {entry.value}m
                            </span>
                          </div>
                        ))}
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-sky-400/15 flex justify-between text-[11px] text-sky-200/70 font-mono">
                      <span>{row.distanceKm} km</span>
                      <span>Load {row.load}</span>
                    </div>
                  </div>
                );
              }}
            />

            {stackBy === "zone"
              ? [1, 2, 3, 4, 5].map((zNum) => {
                  const palette = ZONE_PALETTE[zNum];
                  const dimmed = hoveredZone !== null && hoveredZone !== zNum;
                  return (
                    <Bar
                      key={zNum}
                      dataKey={`z${zNum}`}
                      name={`Z${zNum} ${palette.label}`}
                      stackId="day"
                      fill={palette.color}
                      fillOpacity={dimmed ? 0.25 : 0.92}
                      radius={zNum === 5 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                      className="cursor-pointer"
                    />
                  );
                })
              : SPORT_STACK_KEYS.map((sp, idx) => (
                  <Bar
                    key={sp.key}
                    dataKey={sp.key}
                    name={sp.label}
                    stackId="day"
                    fill={sp.color}
                    fillOpacity={0.9}
                    radius={idx === SPORT_STACK_KEYS.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                    className="cursor-pointer"
                  />
                ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </motion.div>
  );
}
