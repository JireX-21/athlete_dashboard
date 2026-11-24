import { motion } from "framer-motion";
import { ArrowRight, HeartPulse, MapPin } from "lucide-react";
import type { ActivitySummary } from "../types";
import {
  SPORT_META,
  ZONE_PALETTE,
  formatDistance,
  formatDuration,
  formatPaceOrSpeed,
  formatShortDate,
} from "../utils";
import { SportIcon } from "./SportIcon";

interface RecentActivitiesProps {
  activities: ActivitySummary[];
  selectedDate: string | null;
  onOpenActivity: (id: string) => void;
  onViewAll: () => void;
}

export function RecentActivities({
  activities,
  selectedDate,
  onOpenActivity,
  onViewAll,
}: RecentActivitiesProps) {
  const visible = selectedDate
    ? activities.filter((a) => a.start_time.startsWith(selectedDate))
    : activities;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.22 }}
      className="glass-card rounded-2xl p-6 flex flex-col justify-between h-full"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">
            {selectedDate ? `Sessions on ${selectedDate}` : "This Week's Workouts"}
          </h2>
          <p className="mt-1 text-xs text-sky-200/65">
            Click any session to inspect telemetry, route, and lap splits
          </p>
        </div>

        <button
          onClick={onViewAll}
          className="flex items-center gap-1 rounded-xl bg-sky-500/15 border border-sky-400/25 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors cursor-pointer"
        >
          <span>All Activities</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="py-12 text-center text-xs text-sky-200/60">
          No workouts recorded for this selection.
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((act) => {
            const meta = SPORT_META[act.sport_type];
            return (
              <button
                key={act.id}
                onClick={() => onOpenActivity(act.id)}
                className="group text-left rounded-xl bg-[#071326]/75 border border-sky-400/15 p-3.5 hover:border-sky-400/45 hover:bg-sky-900/25 transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-400/20"
                      style={{
                        backgroundColor: `${meta.color}20`,
                        color: meta.color,
                      }}
                    >
                      <SportIcon sport={act.sport_type} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white group-hover:text-sky-200 transition-colors">
                        {act.name}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-sky-200/60">
                        <span>{formatShortDate(act.start_time)}</span>
                        {act.location && (
                          <span className="flex items-center gap-0.5 truncate">
                            <MapPin className="w-3 h-3" />
                            {act.location}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-300 border border-sky-400/15">
                    Load {Math.round(act.training_load)}
                  </span>
                </div>

                {/* Key metrics */}
                <div className="mt-3 flex items-center justify-between text-xs font-mono tabular-nums text-sky-100">
                  <span>{formatDuration(act.duration_seconds, true)}</span>
                  <span>{formatDistance(act.distance_meters)}</span>
                  <span className="text-sky-300">
                    {formatPaceOrSpeed(act.avg_speed_mps, act.sport_type)}
                  </span>
                  <span className="flex items-center gap-1 text-sky-200/80">
                    <HeartPulse className="w-3 h-3 text-sky-400" />
                    {act.avg_hr ?? "—"}
                  </span>
                </div>

                {/* Micro Zone Ribbon */}
                <div className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-sky-950/90">
                  {act.zones.map((z) => {
                    if (z.percentage <= 0) return null;
                    return (
                      <div
                        key={z.zone}
                        style={{
                          width: `${z.percentage}%`,
                          backgroundColor: ZONE_PALETTE[z.zone].color,
                        }}
                        className="h-full"
                      />
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
