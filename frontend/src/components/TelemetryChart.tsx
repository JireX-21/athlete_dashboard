import { useState } from "react";
import {
  Area,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SportType, TelemetryPoint } from "../types";
import { formatClock } from "../utils";

interface TelemetryChartProps {
  telemetry: TelemetryPoint[];
  hrZoneBounds: number[];
  sport: SportType;
}

export function TelemetryChart({ telemetry, hrZoneBounds, sport }: TelemetryChartProps) {
  const hasElevation = telemetry.some((p) => p.elevation_m !== null);
  const hasSpeed = telemetry.some((p) => p.speed_mps > 0.2);
  const hasCadence = telemetry.some((p) => p.cadence !== null);

  const [showSpeed, setShowSpeed] = useState(hasSpeed);
  const [showElev, setShowElev] = useState(hasElevation);
  const [showCadence, setShowCadence] = useState(false);

  if (telemetry.length === 0) {
    return (
      <div className="rounded-2xl bg-[#071326]/70 border border-sky-400/15 p-8 text-center text-xs text-sky-200/60">
        No per-second telemetry stream available for this workout.
      </div>
    );
  }

  const data = telemetry.map((pt) => ({
    timeLabel: formatClock(pt.elapsed_sec),
    elapsed: pt.elapsed_sec,
    hr: pt.hr,
    speedKph: pt.speed_mps > 0 ? Number((pt.speed_mps * 3.6).toFixed(1)) : null,
    elevation: pt.elevation_m,
    cadence: pt.cadence,
  }));

  const z1 = hrZoneBounds[0] ?? 95;
  const z2 = hrZoneBounds[1] ?? 114;
  const z3 = hrZoneBounds[2] ?? 133;
  const z4 = hrZoneBounds[3] ?? 152;
  const z5 = hrZoneBounds[4] ?? 171;
  const zMax = hrZoneBounds[5] ?? 195;

  return (
    <div className="rounded-2xl bg-[#071326]/75 border border-sky-400/15 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-bold text-white">Telemetry Stream</h3>
          <p className="text-xs text-sky-200/60">
            Heart rate plotted against zone bands with optional speed, elevation, and cadence
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="rounded-lg bg-sky-400/20 border border-sky-400/40 px-2.5 py-1 font-semibold text-sky-200">
            HR (bpm)
          </span>
          {hasSpeed && (
            <button
              onClick={() => setShowSpeed((v) => !v)}
              className={`rounded-lg px-2.5 py-1 font-semibold border transition-all cursor-pointer ${
                showSpeed
                  ? "bg-cyan-400/20 border-cyan-400/40 text-cyan-200"
                  : "bg-transparent border-sky-400/15 text-sky-200/55"
              }`}
            >
              {sport === "cycling" ? "Speed (km/h)" : "Speed"}
            </button>
          )}
          {hasElevation && (
            <button
              onClick={() => setShowElev((v) => !v)}
              className={`rounded-lg px-2.5 py-1 font-semibold border transition-all cursor-pointer ${
                showElev
                  ? "bg-blue-500/20 border-blue-400/40 text-blue-200"
                  : "bg-transparent border-sky-400/15 text-sky-200/55"
              }`}
            >
              Elevation
            </button>
          )}
          {hasCadence && (
            <button
              onClick={() => setShowCadence((v) => !v)}
              className={`rounded-lg px-2.5 py-1 font-semibold border transition-all cursor-pointer ${
                showCadence
                  ? "bg-indigo-500/20 border-indigo-400/40 text-indigo-200"
                  : "bg-transparent border-sky-400/15 text-sky-200/55"
              }`}
            >
              Cadence
            </button>
          )}
        </div>
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="elevGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563EB" stopOpacity={0.38} />
                <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="hrAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.32} />
                <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <XAxis
              dataKey="timeLabel"
              tick={{ fill: "#7DD3FC", fontSize: 11 }}
              minTickGap={34}
              axisLine={{ stroke: "rgba(56,189,248,0.18)" }}
              tickLine={false}
            />
            <YAxis
              yAxisId="hr"
              domain={[Math.max(80, z1 - 10), zMax + 5]}
              tick={{ fill: "#BAE6FD", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            {(showSpeed || showElev || showCadence) && (
              <YAxis yAxisId="aux" orientation="right" hide />
            )}
            {showElev && <YAxis yAxisId="elev" orientation="right" hide domain={["dataMin - 15", "dataMax + 35"]} />}

            {/* Subtle HR Zone horizontal bands */}
            <ReferenceArea yAxisId="hr" y1={z1} y2={z2} fill="#BAE6FD" fillOpacity={0.04} />
            <ReferenceArea yAxisId="hr" y1={z2} y2={z3} fill="#38BDF8" fillOpacity={0.05} />
            <ReferenceArea yAxisId="hr" y1={z3} y2={z4} fill="#0EA5E9" fillOpacity={0.06} />
            <ReferenceArea yAxisId="hr" y1={z4} y2={z5} fill="#2563EB" fillOpacity={0.07} />
            <ReferenceArea yAxisId="hr" y1={z5} y2={zMax} fill="#6366F1" fillOpacity={0.08} />

            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const pt = payload[0].payload;
                return (
                  <div className="rounded-xl bg-[#040B16]/95 border border-sky-400/35 px-3 py-2 text-xs shadow-xl backdrop-blur-md">
                    <div className="font-mono font-bold text-white mb-1">{pt.timeLabel}</div>
                    {pt.hr !== null && (
                      <div className="flex justify-between gap-4 text-sky-300 font-mono">
                        <span>Heart Rate</span>
                        <span className="font-bold">{pt.hr} bpm</span>
                      </div>
                    )}
                    {showSpeed && pt.speedKph !== null && (
                      <div className="flex justify-between gap-4 text-cyan-300 font-mono">
                        <span>Speed</span>
                        <span className="font-bold">{pt.speedKph} km/h</span>
                      </div>
                    )}
                    {showElev && pt.elevation !== null && (
                      <div className="flex justify-between gap-4 text-blue-300 font-mono">
                        <span>Elevation</span>
                        <span className="font-bold">{pt.elevation} m</span>
                      </div>
                    )}
                    {showCadence && pt.cadence !== null && (
                      <div className="flex justify-between gap-4 text-indigo-300 font-mono">
                        <span>Cadence</span>
                        <span className="font-bold">{pt.cadence}</span>
                      </div>
                    )}
                  </div>
                );
              }}
            />

            {showElev && (
              <Area
                yAxisId="elev"
                type="monotone"
                dataKey="elevation"
                stroke="#2563EB"
                strokeWidth={1.5}
                fill="url(#elevGrad)"
                dot={false}
              />
            )}

            <Area
              yAxisId="hr"
              type="monotone"
              dataKey="hr"
              stroke="#38BDF8"
              strokeWidth={2.4}
              fill="url(#hrAreaGrad)"
              dot={false}
            />

            {showSpeed && (
              <Line
                yAxisId="aux"
                type="monotone"
                dataKey="speedKph"
                stroke="#22D3EE"
                strokeWidth={1.8}
                dot={false}
              />
            )}

            {showCadence && (
              <Line
                yAxisId="aux"
                type="monotone"
                dataKey="cadence"
                stroke="#818CF8"
                strokeWidth={1.6}
                strokeDasharray="4 3"
                dot={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
