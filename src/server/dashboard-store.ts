import type {
  AgvSummary,
  DashboardEvent,
  DashboardStoreListener
} from "./types.js";

const MAX_EVENTS = 200;

export class DashboardStore {
  private readonly agvs = new Map<string, AgvSummary>();
  private readonly events: DashboardEvent[] = [];
  private readonly listeners = new Set<DashboardStoreListener>();

  updateAgv(summary: AgvSummary) {
    this.agvs.set(summary.serialNumber, summary);
    for (const listener of this.listeners) {
      listener.onAgvUpdate?.(summary);
    }
  }

  getAgv(serialNumber: string) {
    return this.agvs.get(serialNumber);
  }

  listAgvs() {
    return Array.from(this.agvs.values());
  }

  pushEvent(event: DashboardEvent) {
    this.events.push(event);
    while (this.events.length > MAX_EVENTS) {
      this.events.shift();
    }
    for (const listener of this.listeners) {
      listener.onEvent?.(event);
    }
  }

  listEvents() {
    return [...this.events];
  }

  subscribe(listener: DashboardStoreListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
