import type {
  ActivitiesListResponse,
  ActivityDetail,
  RecoverySummaryResponse,
  SortOption,
  SourceParam,
  StatusResponse,
  SyncResponse,
  TrendsResponse,
  WeeklySummaryResponse,
} from "./types";

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) message = String(body.detail);
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStatus: () => fetchJson<StatusResponse>("/api/status"),

  sync: (source: SourceParam) =>
    fetchJson<SyncResponse>(`/api/sync?source=${encodeURIComponent(source)}`, {
      method: "POST",
    }),

  getWeekly: (weekOffset: number, sport: string, source: SourceParam) =>
    fetchJson<WeeklySummaryResponse>(
      `/api/weekly?week_offset=${weekOffset}&sport=${encodeURIComponent(sport)}&source=${encodeURIComponent(source)}`
    ),

  getActivities: (
    weeks: number,
    sport: string,
    search: string,
    sort: SortOption,
    source: SourceParam
  ) =>
    fetchJson<ActivitiesListResponse>(
      `/api/activities?weeks=${weeks}&sport=${encodeURIComponent(sport)}&search=${encodeURIComponent(search)}&sort=${encodeURIComponent(sort)}&source=${encodeURIComponent(source)}`
    ),

  getActivityDetail: (id: string, source: SourceParam) =>
    fetchJson<ActivityDetail>(
      `/api/activities/${encodeURIComponent(id)}?source=${encodeURIComponent(source)}`
    ),

  getTrends: (weeks: number, sport: string, source: SourceParam) =>
    fetchJson<TrendsResponse>(
      `/api/trends?weeks=${weeks}&sport=${encodeURIComponent(sport)}&source=${encodeURIComponent(source)}`
    ),

  getRecoveryWeek: (weekOffset: number, source: SourceParam) =>
    fetchJson<RecoverySummaryResponse>(
      `/api/recovery?week_offset=${weekOffset}&source=${encodeURIComponent(source)}`
    ),

  getRecoveryRange: (days: number, source: SourceParam) =>
    fetchJson<RecoverySummaryResponse>(
      `/api/recovery?days=${days}&source=${encodeURIComponent(source)}`
    ),
};
