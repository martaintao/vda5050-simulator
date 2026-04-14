import type { DashboardEvent } from "../types.js";

export interface EventFilters {
  serialNumber?: string;
  eventType?: string;
}

export function hasActiveEventFilters(filters: EventFilters): boolean {
  return Boolean(filters.serialNumber || filters.eventType);
}

export function syncDisplayedEvents(
  liveEvents: DashboardEvent[],
  currentEvents: DashboardEvent[],
  filters: EventFilters
): DashboardEvent[] {
  if (hasActiveEventFilters(filters)) {
    return currentEvents;
  }

  return liveEvents;
}
