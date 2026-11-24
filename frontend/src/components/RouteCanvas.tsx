import { useMemo, useState } from "react";
import type { RoutePoint } from "../types";

interface RouteCanvasProps {
  route: RoutePoint[];
  hrZoneBounds: number[];
}

function colorForPoint(pt: RoutePoint, mode: "hr" | "speed", bounds: number[], minSpd: number, maxSpd: number): string {
  if (mode === "hr" && pt.hr) {
    if (pt.hr < (bounds[1] ?? 114)) return "#BAE6FD";
    if (pt.hr < (bounds[2] ?? 133)) return "#38BDF8";
    if (pt.hr < (bounds[3] ?? 152)) return "#0EA5E9";
    if (pt.hr < (bounds[4] ?? 171)) return "#2563EB";
    return "#6366F1";
  }
  const span = Math.max(0.2, maxSpd - minSpd);
  const ratio = Math.max(0, Math.min(1, (pt.speed_mps - minSpd) / span));
  if (ratio < 0.25) return "#BAE6FD";
  if (ratio < 0.5) return "#38BDF8";
  if (ratio < 0.75) return "#0EA5E9";
  return "#2563EB";
}

export function RouteCanvas({ route, hrZoneBounds }: RouteCanvasProps) {
  const [colorBy, setColorBy] = useState<"hr" | "speed">("hr");

  const projected = useMemo(() => {
    if (route.length < 2) return null;

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minSpd = Infinity;
    let maxSpd = -Infinity;

    for (const p of route) {
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
      if (p.lon < minLon) minLon = p.lon;
      if (p.lon > maxLon) maxLon = p.lon;
      if (p.speed_mps < minSpd) minSpd = p.speed_mps;
      if (p.speed_mps > maxSpd) maxSpd = p.speed_mps;
    }

    const w = 360;
    const h = 210;
    const pad = 22;
    const latSpan = Math.max(0.0005, maxLat - minLat);
    const lonSpan = Math.max(0.0005, maxLon - minLon);
    const scale = Math.min((w - pad * 2) / lonSpan, (h - pad * 2) / latSpan);

    const xOff = (w - lonSpan * scale) / 2;
    const yOff = (h - latSpan * scale) / 2;

    const pts = route.map((p) => ({
      x: xOff + (p.lon - minLon) * scale,
      y: h - (yOff + (p.lat - minLat) * scale),
      raw: p,
    }));

    return { pts, w, h, minSpd, maxSpd };
  }, [route]);

  if (!projected) return null;

  const { pts, w, h, minSpd, maxSpd } = projected;
  const startPt = pts[0];
  const endPt = pts[pts.length - 1];

  return (
    <div className="rounded-2xl bg-[#071326]/75 border border-sky-400/15 p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-sky-200/80">
            GPS Route Trace
          </h3>
          <span className="text-[11px] text-sky-200/50">
            Colored by {colorBy === "hr" ? "Heart Rate Zone" : "Pace / Speed"}
          </span>
        </div>
        <div className="flex items-center rounded-lg bg-[#040B16] p-0.5 border border-sky-400/15 text-[11px]">
          <button
            onClick={() => setColorBy("hr")}
            className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
              colorBy === "hr" ? "bg-sky-500/25 text-white" : "text-sky-200/60"
            }`}
          >
            HR
          </button>
          <button
            onClick={() => setColorBy("speed")}
            className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
              colorBy === "speed" ? "bg-sky-500/25 text-white" : "text-sky-200/60"
            }`}
          >
            Speed
          </button>
        </div>
      </div>

      <div className="relative flex items-center justify-center rounded-xl bg-[#040B16]/85 border border-sky-400/10 overflow-hidden">
        {/* Subtle coordinate grid */}
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-48">
          <defs>
            <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {[40, 85, 130, 175].map((y) => (
            <line
              key={`h-${y}`}
              x1="0"
              y1={y}
              x2={w}
              y2={y}
              stroke="rgba(56,189,248,0.06)"
              strokeDasharray="3 3"
            />
          ))}
          {[60, 120, 180, 240, 300].map((x) => (
            <line
              key={`v-${x}`}
              x1={x}
              y1="0"
              x2={x}
              y2={h}
              stroke="rgba(56,189,248,0.06)"
              strokeDasharray="3 3"
            />
          ))}

          {/* Colored segments */}
          <g filter="url(#routeGlow)" strokeLinecap="round" strokeLinejoin="round">
            {pts.slice(1).map((pt, idx) => {
              const prev = pts[idx];
              const stroke = colorForPoint(pt.raw, colorBy, hrZoneBounds, minSpd, maxSpd);
              return (
                <line
                  key={idx}
                  x1={prev.x}
                  y1={prev.y}
                  x2={pt.x}
                  y2={pt.y}
                  stroke={stroke}
                  strokeWidth="3.2"
                />
              );
            })}
          </g>

          {/* Start & End markers */}
          <circle cx={startPt.x} cy={startPt.y} r="5.5" fill="#22D3EE" stroke="#040B16" strokeWidth="2" />
          <circle cx={endPt.x} cy={endPt.y} r="5.5" fill="#6366F1" stroke="#040B16" strokeWidth="2" />
        </svg>

        <div className="absolute bottom-2 right-2.5 flex items-center gap-3 text-[10px] font-mono text-sky-200/75 bg-[#040B16]/80 px-2 py-1 rounded-md border border-sky-400/15">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-cyan-400" /> Start
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-indigo-500" /> Finish
          </span>
        </div>
      </div>
    </div>
  );
}
