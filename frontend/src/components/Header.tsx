import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type {
  DataSource,
  SourceParam,
  SportType,
  StatusResponse,
  ViewTab,
} from "../types";
import { formatDateRange } from "../utils";

interface HeaderProps {
  activeTab: ViewTab;
  onTabChange: (tab: ViewTab) => void;
  weekOffset: number;
  onWeekOffsetChange: (offset: number) => void;
  weekStart?: string;
  weekEnd?: string;
  sportFilter: string;
  onSportFilterChange: (sport: string) => void;
  status: StatusResponse | null;
  effectiveSource: DataSource;
  sourceParam: SourceParam;
  syncing: boolean;
  onSync: () => void;
  onOpenConnection: () => void;
}

const TABS: { id: ViewTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "activities", label: "Activities" },
  { id: "trends", label: "Trends" },
];

const SPORTS: { id: string; label: SportType | "All" | string }[] = [
  { id: "all", label: "All Sports" },
  { id: "running", label: "Running" },
  { id: "cycling", label: "Cycling" },
  { id: "swimming", label: "Swimming" },
  { id: "trail", label: "Trail" },
  { id: "strength", label: "Strength" },
];

export function Header({
  activeTab,
  onTabChange,
  weekOffset,
  onWeekOffsetChange,
  weekStart,
  weekEnd,
  sportFilter,
  onSportFilterChange,
  status,
  effectiveSource,
  syncing,
  onSync,
  onOpenConnection,
}: HeaderProps) {
  const isLive = effectiveSource === "garmin";

  return (
    <header className="sticky top-0 z-30 border-b border-sky-400/15 bg-[#040B16]/80 backdrop-blur-xl">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400/25 via-blue-500/25 to-indigo-500/30 border border-sky-400/35 shadow-[0_0_24px_rgba(14,165,233,0.3)]">
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5 text-sky-300"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="2 12 6 12 9 4 13 20 16 10 18 12 22 12" />
              </svg>
              <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-sky-400" />
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">
                  BluePulse
                </h1>
                <span className="hidden sm:inline-block rounded-md bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-300 border border-sky-400/20">
                  Garmin Telemetry
                </span>
              </div>
              <p className="text-xs text-sky-200/60">
                {status?.athlete_name ?? "Athlete"} • Zone & Load Intelligence
              </p>
            </div>
          </div>

          {/* Segmented View Tabs */}
          <nav
            aria-label="Primary sections"
            className="flex items-center rounded-xl bg-[#071326]/90 p-1 border border-sky-400/15"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onTabChange(tab.id)}
                  className={`relative px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    active ? "text-white" : "text-sky-200/65 hover:text-sky-100"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="activeHeaderTab"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-sky-500/30 via-blue-600/35 to-indigo-500/30 border border-sky-400/35 shadow-[0_0_16px_rgba(14,165,233,0.22)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Status & Sync */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={onOpenConnection}
              className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium border transition-all cursor-pointer ${
                isLive
                  ? "bg-sky-500/15 border-sky-400/35 text-sky-200 hover:bg-sky-500/25"
                  : "bg-blue-950/70 border-sky-400/20 text-sky-200/85 hover:border-sky-400/40"
              }`}
              title="Configure Garmin API connection"
            >
              {isLive ? (
                <ShieldCheck className="w-3.5 h-3.5 text-sky-300" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              )}
              <span>{isLive ? "Garmin Live" : "Demo Mode"}</span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isLive ? "bg-cyan-400 shadow-[0_0_8px_#22d3ee]" : "bg-sky-400"
                }`}
              />
            </button>

            <button
              onClick={onSync}
              disabled={syncing}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_4px_18px_rgba(14,165,233,0.35)] hover:brightness-110 active:scale-[0.98] disabled:opacity-60 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
              <span>{syncing ? "Syncing..." : "Sync"}</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-sky-400/10">
          {/* Sport pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {SPORTS.map((sp) => {
              const selected = sportFilter === sp.id;
              return (
                <button
                  key={sp.id}
                  onClick={() => onSportFilterChange(sp.id)}
                  className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer border ${
                    selected
                      ? "bg-sky-500/20 text-sky-100 border-sky-400/40 shadow-[0_0_12px_rgba(56,189,248,0.18)]"
                      : "bg-transparent text-sky-200/60 border-transparent hover:bg-sky-900/30 hover:text-sky-100"
                  }`}
                >
                  {sp.label}
                </button>
              );
            })}
          </div>

          {/* Week Navigator (prominent on Overview) */}
          {activeTab === "overview" && (
            <div className="flex items-center gap-2">
              {weekOffset !== 0 && (
                <button
                  onClick={() => onWeekOffsetChange(0)}
                  className="flex items-center gap-1 rounded-lg border border-sky-400/25 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/20 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>This Week</span>
                </button>
              )}
              <div className="flex items-center rounded-xl bg-[#071326]/90 border border-sky-400/20 px-1 py-0.5">
                <button
                  onClick={() => onWeekOffsetChange(Math.max(-52, weekOffset - 1))}
                  className="p-1.5 rounded-lg text-sky-200/75 hover:text-white hover:bg-sky-500/15 transition-colors cursor-pointer"
                  aria-label="Previous week"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 text-xs font-semibold font-mono tabular-nums text-sky-100 min-w-[138px] text-center">
                  {weekStart && weekEnd
                    ? formatDateRange(weekStart, weekEnd)
                    : weekOffset === 0
                    ? "Current Week"
                    : `${weekOffset}w`}
                </span>
                <button
                  onClick={() => onWeekOffsetChange(Math.min(0, weekOffset + 1))}
                  disabled={weekOffset >= 0}
                  className="p-1.5 rounded-lg text-sky-200/75 hover:text-white hover:bg-sky-500/15 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  aria-label="Next week"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
