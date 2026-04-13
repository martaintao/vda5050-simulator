import type {
  DashboardAgvSummary,
  DashboardEvent,
  DashboardHealth,
  DashboardSocketMessage
} from "./types.js";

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
  return fetchJson<DashboardAgvSummary[]>("/api/agvs");
}

export function fetchEvents() {
  return fetchJson<DashboardEvent[]>("/api/events");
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
