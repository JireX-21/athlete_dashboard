import type { SportType } from "./types";

export const ZONE_PALETTE: Record<
  number,
  { color: string; glow: string; bg: string; label: string; short: string }
> = {
  1: {
    color: "#BAE6FD",
    glow: "rgba(186, 230, 253, 0.35)",
    bg: "bg-sky-200/15 text-sky-200 border-sky-200/25",
    label: "Recovery",
    short: "Z1",
  },
  2: {
    color: "#38BDF8",
    glow: "rgba(56, 189, 248, 0.42)",
    bg: "bg-sky-400/15 text-sky-300 border-sky-400/30",
    label: "Aerobic",
    short: "Z2",
  },
  3: {
    color: "#0EA5E9",
    glow: "rgba(14, 165, 233, 0.46)",
    bg: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    label: "Tempo",
    short: "Z3",
  },
  4: {
    color: "#2563EB",
    glow: "rgba(37, 99, 235, 0.50)",
    bg: "bg-blue-600/20 text-blue-300 border-blue-500/35",
    label: "Threshold",
    short: "Z4",
  },
  5: {
    color: "#6366F1",
    glow: "rgba(99, 102, 241, 0.52)",
    bg: "bg-indigo-500/20 text-indigo-300 border-indigo-400/35",
    label: "Peak / VO2",
    short: "Z5",
  },
};

export const SPORT_META: Record<
  SportType,
  { label: string; color: string; pillBg: string }
> = {
  running: {
    label: "Running",
    color: "#38BDF8",
    pillBg: "bg-sky-500/15 text-sky-300 border-sky-400/25",
  },
  cycling: {
    label: "Cycling",
    color: "#2563EB",
    pillBg: "bg-blue-600/20 text-blue-300 border-blue-500/30",
  },
  swimming: {
    label: "Swimming",
    color: "#22D3EE",
    pillBg: "bg-cyan-500/15 text-cyan-300 border-cyan-400/25",
  },
  trail: {
    label: "Trail",
    color: "#0EA5E9",
    pillBg: "bg-sky-600/20 text-sky-200 border-sky-500/30",
  },
  strength: {
    label: "Strength",
    color: "#6366F1",
    pillBg: "bg-indigo-500/20 text-indigo-300 border-indigo-400/30",
  },
  other: {
    label: "Other",
    color: "#7DD3FC",
    pillBg: "bg-slate-700/40 text-sky-200 border-sky-300/20",
  },
};

export function formatDuration(seconds: number, compact = false): string {
  const s = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;

  if (compact) {
    if (hrs > 0) return `${hrs}h ${mins.toString().padStart(2, "0")}m`;
    return `${mins}m`;
  }
  if (hrs > 0) return `${hrs}h ${mins.toString().padStart(2, "0")}m`;
  if (mins > 0) return `${mins}m ${secs.toString().padStart(2, "0")}s`;
  return `${secs}s`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatDistance(meters: number): string {
  if (meters <= 0) return "—";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatPaceOrSpeed(speedMps: number, sport: SportType): string {
  if (!speedMps || speedMps <= 0.1) return "—";
  if (sport === "cycling") {
    return `${(speedMps * 3.6).toFixed(1)} km/h`;
  }
  if (sport === "swimming") {
    const secPer100 = 100 / speedMps;
    const m = Math.floor(secPer100 / 60);
    const sec = Math.round(secPer100 % 60);
    return `${m}:${sec.toString().padStart(2, "0")} /100m`;
  }
  const secPerKm = 1000 / speedMps;
  const m = Math.floor(secPerKm / 60);
  const sec = Math.round(secPerKm % 60);
  return `${m}:${sec.toString().padStart(2, "0")} /km`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatDateRange(startIso: string, endIso: string): string {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  const sStr = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const eStr = end.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${sStr} – ${eStr}`;
}
