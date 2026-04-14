import type {
  DashboardAgvDetail,
  DashboardEvent,
  DashboardHealth,
  HistoryQueryResult,
  DashboardSocketMessage
} from "./types.js";

export interface FetchHistoryEventsParams {
  serialNumber?: string;
  type?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

interface HistoryEventResponseItem
  extends Omit<DashboardEvent, "type"> {
  type?: string;
  eventType?: string;
}

export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export function fetchHealth() {
  return fetchJson<DashboardHealth>("/api/health");
}

export function fetchAgvs() {
  return fetchJson<DashboardAgvDetail[]>("/api/agvs");
}

export function fetchEvents() {
  return fetchJson<DashboardEvent[]>("/api/events");
}

export function fetchHistoryEvents(params: FetchHistoryEventsParams) {
  const search = new URLSearchParams();
  if (params.serialNumber) search.set("serialNumber", params.serialNumber);
  if (params.type) search.set("type", params.type);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  if (params.offset !== undefined) search.set("offset", String(params.offset));

  return fetchJson<HistoryQueryResult<HistoryEventResponseItem>>(
    `/api/history/events?${search.toString()}`
  ).then((result) => ({
    ...result,
    items: result.items.map((item) => ({
      ...item,
      type: item.type ?? item.eventType ?? ""
    }))
  }));
}

export function connectDashboardSocket(
  onMessage: (message: DashboardSocketMessage) => void
) {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(`${protocol}//${window.location.host}/ws`);

  socket.addEventListener("message", (event) => {
    onMessage(JSON.parse(event.data) as DashboardSocketMessage);
  });

  return socket;
}
