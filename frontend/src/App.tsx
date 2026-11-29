import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { ActivityExplorer } from "./components/ActivityExplorer";
import { ConnectionModal } from "./components/ConnectionModal";
import { DailyVolumeChart } from "./components/DailyVolumeChart";
import { Header } from "./components/Header";
import { KpiStrip } from "./components/KpiStrip";
import { RecentActivities } from "./components/RecentActivities";
import { RecoveryCard } from "./components/RecoveryCard";
import { SportMixCard } from "./components/SportMixCard";
import { TrendsView } from "./components/TrendsView";
import { ZoneVisualizer } from "./components/ZoneVisualizer";
import type {
  ActivityDetail,
  ActivitySummary,
  RecoverySummaryResponse,
  SortOption,
  SourceParam,
  StatusResponse,
  TrendsResponse,
  ViewTab,
  WeeklySummaryResponse,
} from "./types";

export function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>("overview");
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [sportFilter, setSportFilter] = useState<string>("all");
  const [sourceParam, setSourceParam] = useState<SourceParam>("auto");

  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [weekly, setWeekly] = useState<WeeklySummaryResponse | null>(null);
  const [weeklyLoading, setWeeklyLoading] = useState<boolean>(true);

  const [activities, setActivities] = useState<ActivitySummary[]>([]);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [activityDetail, setActivityDetail] = useState<ActivityDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [search, setSearch] = useState<string>("");
  const [sort, setSort] = useState<SortOption>("date_desc");

  const [trends, setTrends] = useState<TrendsResponse | null>(null);
  const [trendsLoading, setTrendsLoading] = useState<boolean>(false);
  const [trendWeeks, setTrendWeeks] = useState<number>(12);

  const [recoveryWeek, setRecoveryWeek] = useState<RecoverySummaryResponse | null>(null);
  const [recoveryTrends, setRecoveryTrends] = useState<RecoverySummaryResponse | null>(null);

  const [hoveredZone, setHoveredZone] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [connectionOpen, setConnectionOpen] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const s = await api.getStatus();
      setStatus(s);
    } catch {
      // handled by main data calls
    }
  }, []);

  const loadWeekly = useCallback(async () => {
    setWeeklyLoading(true);
    try {
      const [data, recData] = await Promise.all([
        api.getWeekly(weekOffset, sportFilter, sourceParam),
        api.getRecoveryWeek(weekOffset, sourceParam).catch(() => null),
      ]);
      setWeekly(data);
      if (recData) setRecoveryWeek(recData);
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to load weekly stats");
    } finally {
      setWeeklyLoading(false);
    }
  }, [weekOffset, sportFilter, sourceParam]);

  const loadActivities = useCallback(async () => {
    try {
      const data = await api.getActivities(12, sportFilter, search, sort, sourceParam);
      setActivities(data.activities);
      setSelectedActivityId((prev) => {
        if (prev && data.activities.some((a) => a.id === prev)) return prev;
        return data.activities[0]?.id ?? null;
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to load activities");
    }
  }, [sportFilter, search, sort, sourceParam]);

  const loadTrends = useCallback(async () => {
    setTrendsLoading(true);
    try {
      const [data, recData] = await Promise.all([
        api.getTrends(trendWeeks, sportFilter, sourceParam),
        api.getRecoveryRange(Math.min(84, trendWeeks * 7), sourceParam).catch(() => null),
      ]);
      setTrends(data);
      if (recData) setRecoveryTrends(recData);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to load trends");
    } finally {
      setTrendsLoading(false);
    }
  }, [trendWeeks, sportFilter, sourceParam]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    setSelectedDate(null);
    loadWeekly();
  }, [loadWeekly]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  useEffect(() => {
    if (activeTab === "trends" || trends === null) {
      loadTrends();
    }
  }, [activeTab, loadTrends]);

  useEffect(() => {
    if (!selectedActivityId) {
      setActivityDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    api
      .getActivityDetail(selectedActivityId, sourceParam)
      .then((detail) => {
        if (!cancelled) setActivityDetail(detail);
      })
      .catch(() => {
        if (!cancelled) setActivityDetail(null);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedActivityId, sourceParam]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await api.sync(sourceParam);
      if (!res.ok && res.error) {
        setErrorBanner(res.error);
      } else {
        setErrorBanner(null);
      }
      await Promise.all([loadStatus(), loadWeekly(), loadActivities(), loadTrends()]);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const handleOpenActivity = (id: string) => {
    setSelectedActivityId(id);
    setActiveTab("activities");
  };

  const effectiveSource =
    weekly?.source ?? status?.effective_source ?? "demo";

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        weekOffset={weekOffset}
        onWeekOffsetChange={setWeekOffset}
        weekStart={weekly?.week_start}
        weekEnd={weekly?.week_end}
        sportFilter={sportFilter}
        onSportFilterChange={setSportFilter}
        status={status}
        effectiveSource={effectiveSource}
        sourceParam={sourceParam}
        syncing={syncing}
        onSync={handleSync}
        onOpenConnection={() => setConnectionOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {errorBanner && (
          <div className="rounded-xl bg-blue-950/80 border border-sky-400/35 px-4 py-3 text-xs text-sky-100 flex items-center justify-between gap-4">
            <span>{errorBanner}</span>
            <button
              onClick={() => setErrorBanner(null)}
              className="text-sky-300 hover:text-white font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === "overview" && (
          <>
            {weeklyLoading && !weekly ? (
              <div className="space-y-6 animate-pulse">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="glass-card rounded-2xl h-36" />
                  ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-6 glass-card rounded-2xl h-96" />
                  <div className="lg:col-span-6 glass-card rounded-2xl h-96" />
                </div>
              </div>
            ) : (
              weekly && (
                <div className="space-y-6">
                  <KpiStrip data={weekly} />

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-6">
                      <ZoneVisualizer
                        zones={weekly.zones}
                        totalSeconds={weekly.total_seconds}
                        polarityLabel={weekly.polarity_label}
                        polarityDescription={weekly.polarity_description}
                        hoveredZone={hoveredZone}
                        onHoverZone={setHoveredZone}
                      />
                    </div>
                    <div className="lg:col-span-6">
                      <DailyVolumeChart
                        daily={weekly.daily}
                        hoveredZone={hoveredZone}
                        selectedDate={selectedDate}
                        onSelectDate={setSelectedDate}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-4">
                      <SportMixCard
                        items={weekly.sport_breakdown}
                        totalSeconds={weekly.total_seconds}
                      />
                    </div>
                    <div className="lg:col-span-8">
                      <RecentActivities
                        activities={weekly.activities}
                        selectedDate={selectedDate}
                        onOpenActivity={handleOpenActivity}
                        onViewAll={() => setActiveTab("activities")}
                      />
                    </div>
                  </div>

                  <RecoveryCard data={recoveryWeek} />
                </div>
              )
            )}
          </>
        )}

        {activeTab === "activities" && (
          <ActivityExplorer
            activities={activities}
            selectedId={selectedActivityId}
            onSelectActivity={setSelectedActivityId}
            detail={activityDetail}
            detailLoading={detailLoading}
            search={search}
            onSearchChange={setSearch}
            sort={sort}
            onSortChange={setSort}
          />
        )}

        {activeTab === "trends" && (
          <TrendsView
            data={trends}
            recovery={recoveryTrends}
            sportFilter={sportFilter}
            loading={trendsLoading}
            weeks={trendWeeks}
            onWeeksChange={setTrendWeeks}
          />
        )}
      </main>

      <ConnectionModal
        open={connectionOpen}
        onClose={() => setConnectionOpen(false)}
        status={status}
        sourceParam={sourceParam}
        onSourceParamChange={(s) => {
          setSourceParam(s);
          setConnectionOpen(false);
        }}
      />
    </div>
  );
}

export default App;
