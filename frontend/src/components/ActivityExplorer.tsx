import { ArrowUpDown, Search } from "lucide-react";
import type { ActivityDetail as ActivityDetailType, ActivitySummary, SortOption } from "../types";
import {
  SPORT_META,
  ZONE_PALETTE,
  formatDistance,
  formatDuration,
  formatShortDate,
} from "../utils";
import { ActivityDetail } from "./ActivityDetail";
import { SportIcon } from "./SportIcon";

interface ActivityExplorerProps {
  activities: ActivitySummary[];
  selectedId: string | null;
  onSelectActivity: (id: string) => void;
  detail: ActivityDetailType | null;
  detailLoading: boolean;
  search: string;
  onSearchChange: (q: string) => void;
  sort: SortOption;
  onSortChange: (s: SortOption) => void;
}

export function ActivityExplorer({
  activities,
  selectedId,
  onSelectActivity,
  detail,
  detailLoading,
  search,
  onSearchChange,
  sort,
  onSortChange,
}: ActivityExplorerProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Master List */}
      <div className="lg:col-span-4 glass-card rounded-2xl p-4 lg:sticky lg:top-36">
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-sky-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search workouts or locations..."
              className="w-full rounded-xl bg-[#040B16]/90 border border-sky-400/20 pl-9 pr-3 py-2 text-xs text-white placeholder:text-sky-200/40 focus:outline-none focus:border-sky-400/50"
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-sky-200/60 font-mono">
              {activities.length} workout{activities.length === 1 ? "" : "s"}
            </span>
            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-sky-300/70" />
              <select
                value={sort}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                className="rounded-lg bg-[#071326] border border-sky-400/20 px-2 py-1 text-xs text-sky-100 focus:outline-none cursor-pointer"
              >
                <option value="date_desc">Newest First</option>
                <option value="duration_desc">Longest Duration</option>
                <option value="distance_desc">Greatest Distance</option>
                <option value="load_desc">Highest Load</option>
                <option value="hr_desc">Highest Avg HR</option>
              </select>
            </div>
          </div>
        </div>

        <div className="mt-3 max-h-[65vh] overflow-y-auto space-y-2 pr-1">
          {activities.length === 0 ? (
            <div className="py-10 text-center text-xs text-sky-200/60">
              No matching activities found.
            </div>
          ) : (
            activities.map((act) => {
              const active = act.id === selectedId;
              const meta = SPORT_META[act.sport_type];
              return (
                <button
                  key={act.id}
                  onClick={() => onSelectActivity(act.id)}
                  className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-sky-500/20 to-blue-600/20 border-sky-400/50 shadow-[0_0_20px_rgba(14,165,233,0.18)]"
                      : "bg-[#071326]/65 border-sky-400/10 hover:border-sky-400/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                        style={{ backgroundColor: `${meta.color}20`, color: meta.color }}
                      >
                        <SportIcon sport={act.sport_type} className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate text-xs font-bold text-white">
                        {act.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] font-mono text-sky-200/60">
                      {formatShortDate(act.start_time)}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-sky-200/80">
                    <span>{formatDuration(act.duration_seconds, true)}</span>
                    <span>{formatDistance(act.distance_meters)}</span>
                    <span>{act.avg_hr ? `${act.avg_hr} bpm` : "—"}</span>
                    <span className="text-sky-300">L {Math.round(act.training_load)}</span>
                  </div>

                  <div className="mt-2 flex h-1 w-full overflow-hidden rounded-full bg-sky-950">
                    {act.zones.map((z) =>
                      z.percentage > 0 ? (
                        <div
                          key={z.zone}
                          style={{
                            width: `${z.percentage}%`,
                            backgroundColor: ZONE_PALETTE[z.zone].color,
                          }}
                        />
                      ) : null
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Detail Pane */}
      <div className="lg:col-span-8">
        <ActivityDetail detail={detail} loading={detailLoading} />
      </div>
    </div>
  );
}
