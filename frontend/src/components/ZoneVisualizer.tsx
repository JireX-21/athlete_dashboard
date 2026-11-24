import { motion } from "framer-motion";
import { Disc, StretchHorizontal } from "lucide-react";
import { useState } from "react";
import type { ZoneStat } from "../types";
import { ZONE_PALETTE, formatDuration } from "../utils";

interface ZoneVisualizerProps {
  zones: ZoneStat[];
  totalSeconds: number;
  polarityLabel: string;
  polarityDescription: string;
  hoveredZone: number | null;
  onHoverZone: (zone: number | null) => void;
}

export function ZoneVisualizer({
  zones,
  totalSeconds,
  polarityLabel,
  polarityDescription,
  hoveredZone,
  onHoverZone,
}: ZoneVisualizerProps) {
  const [mode, setMode] = useState<"rings" | "ribbon">("rings");

  const dominantZone =
    zones.length > 0
      ? zones.reduce((best, cur) => (cur.seconds > best.seconds ? cur : best), zones[0])
      : null;

  const focusedZone =
    hoveredZone !== null ? zones.find((z) => z.zone === hoveredZone) ?? dominantZone : dominantZone;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.08 }}
      className="glass-card rounded-2xl p-6 flex flex-col justify-between h-full"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-white">Time in HR Zones</h2>
            <span className="rounded-full bg-sky-500/15 border border-sky-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200">
              {polarityLabel}
            </span>
          </div>
          <p className="mt-1 text-xs text-sky-200/65 max-w-md">{polarityDescription}</p>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center rounded-xl bg-[#071326] p-1 border border-sky-400/15">
          <button
            onClick={() => setMode("rings")}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
              mode === "rings"
                ? "bg-sky-500/25 text-white border border-sky-400/35"
                : "text-sky-200/60 hover:text-white border border-transparent"
            }`}
          >
            <Disc className="w-3.5 h-3.5" />
            <span>Rings</span>
          </button>
          <button
            onClick={() => setMode("ribbon")}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
              mode === "ribbon"
                ? "bg-sky-500/25 text-white border border-sky-400/35"
                : "text-sky-200/60 hover:text-white border border-transparent"
            }`}
          >
            <StretchHorizontal className="w-3.5 h-3.5" />
            <span>Ribbon</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Left Graphic: Concentric Polar Rings OR Proportional Ribbon */}
        <div className="md:col-span-5 flex flex-col items-center justify-center">
          {mode === "rings" ? (
            <div className="relative w-56 h-56 flex items-center justify-center">
              <svg viewBox="0 0 240 240" className="w-full h-full -rotate-90 overflow-visible">
                <defs>
                  {zones.map((z) => (
                    <filter key={`glow-${z.zone}`} id={`zone-glow-${z.zone}`} x="-30%" y="-30%" width="160%" height="160%">
                      <feGaussianBlur stdDeviation="3.5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  ))}
                </defs>
                {/* Render Z1 outer -> Z5 inner concentric arcs */}
                {zones.map((z, idx) => {
                  const radius = 104 - idx * 14.5;
                  const circumference = 2 * Math.PI * radius;
                  // Scale ring sweep relative to max zone or full circle with a generous visual arc
                  const visualPct = totalSeconds > 0 ? Math.max(z.seconds > 0 ? 4 : 0, z.percentage) : 0;
                  const dashOffset = circumference * (1 - Math.min(100, visualPct) / 100);
                  const palette = ZONE_PALETTE[z.zone];
                  const isDimmed = hoveredZone !== null && hoveredZone !== z.zone;
                  const isFocused = hoveredZone === z.zone;

                  return (
                    <g
                      key={z.zone}
                      onMouseEnter={() => onHoverZone(z.zone)}
                      onMouseLeave={() => onHoverZone(null)}
                      className="cursor-pointer transition-opacity duration-200"
                      style={{ opacity: isDimmed ? 0.28 : 1 }}
                    >
                      <circle
                        cx="120"
                        cy="120"
                        r={radius}
                        fill="none"
                        stroke="rgba(56, 189, 248, 0.1)"
                        strokeWidth={isFocused ? 10 : 8.5}
                      />
                      <motion.circle
                        cx="120"
                        cy="120"
                        r={radius}
                        fill="none"
                        stroke={palette.color}
                        strokeWidth={isFocused ? 10.5 : 8.5}
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        initial={{ strokeDashoffset: circumference }}
                        animate={{ strokeDashoffset: dashOffset }}
                        transition={{ duration: 0.85, delay: idx * 0.06, ease: "easeOut" }}
                        filter={isFocused ? `url(#zone-glow-${z.zone})` : undefined}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Center Callout */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-8">
                {focusedZone && totalSeconds > 0 ? (
                  <>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-sky-300/75">
                      {hoveredZone ? `Zone ${focusedZone.zone}` : "Dominant"}
                    </span>
                    <span className="mt-0.5 text-2xl font-extrabold font-mono tabular-nums text-white">
                      {focusedZone.percentage.toFixed(0)}%
                    </span>
                    <span className="text-[11px] font-semibold text-sky-200">
                      {focusedZone.name}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-sky-200/60">No Data</span>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full space-y-4 py-4">
              <div className="relative h-14 w-full rounded-2xl bg-[#071326] p-1.5 border border-sky-400/20 flex gap-1 overflow-hidden">
                {zones.map((z) => {
                  if (z.percentage <= 0) return null;
                  const palette = ZONE_PALETTE[z.zone];
                  const isDimmed = hoveredZone !== null && hoveredZone !== z.zone;
                  return (
                    <motion.div
                      key={z.zone}
                      onMouseEnter={() => onHoverZone(z.zone)}
                      onMouseLeave={() => onHoverZone(null)}
                      initial={{ width: 0 }}
                      animate={{ width: `${z.percentage}%` }}
                      transition={{ duration: 0.7, ease: "easeOut" }}
                      style={{
                        backgroundColor: palette.color,
                        opacity: isDimmed ? 0.3 : 1,
                        boxShadow: hoveredZone === z.zone ? `0 0 18px ${palette.glow}` : undefined,
                      }}
                      className="h-full rounded-xl cursor-pointer flex items-center justify-center overflow-hidden transition-opacity"
                    >
                      {z.percentage >= 12 && (
                        <span className="text-[11px] font-bold font-mono text-[#040B16]">
                          Z{z.zone}
                        </span>
                      )}
                    </motion.div>
                  );
                })}
              </div>
              <div className="rounded-xl bg-[#071326]/80 border border-sky-400/15 p-3.5 flex items-center justify-between text-xs">
                <span className="text-sky-200/70">Total Zone Tracked</span>
                <span className="font-mono font-bold text-white">
                  {formatDuration(totalSeconds)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right Breakdown Rows */}
        <div className="md:col-span-7 space-y-2.5">
          {zones.map((z) => {
            const palette = ZONE_PALETTE[z.zone];
            const isHovered = hoveredZone === z.zone;
            const isDimmed = hoveredZone !== null && hoveredZone !== z.zone;

            return (
              <div
                key={z.zone}
                onMouseEnter={() => onHoverZone(z.zone)}
                onMouseLeave={() => onHoverZone(null)}
                className={`group rounded-xl px-3.5 py-2.5 border transition-all cursor-pointer ${
                  isHovered
                    ? "bg-sky-500/15 border-sky-400/45 shadow-[0_0_18px_rgba(56,189,248,0.16)]"
                    : "bg-[#071326]/65 border-sky-400/10 hover:border-sky-400/30"
                }`}
                style={{ opacity: isDimmed ? 0.55 : 1 }}
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: palette.color,
                        boxShadow: `0 0 10px ${palette.glow}`,
                      }}
                    />
                    <span className="font-mono font-bold text-sky-100">Z{z.zone}</span>
                    <span className="font-semibold text-white">{z.name}</span>
                    <span className="hidden sm:inline text-[11px] font-mono text-sky-200/50">
                      ({z.bpm_range})
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-sky-100 font-semibold">
                      {formatDuration(z.seconds)}
                    </span>
                    <span className="w-12 text-right font-bold text-sky-300">
                      {z.percentage.toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-2 h-1.5 w-full rounded-full bg-sky-950/90 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${z.percentage}%` }}
                    transition={{ duration: 0.75, ease: "easeOut" }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: palette.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
