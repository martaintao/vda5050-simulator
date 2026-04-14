import type { DashboardEvent } from "../types.js";

export interface LiveEventFilters {
  serialNumber?: string;
  eventType?: string;
  keyword?: string;
}

function normalizeFilterValue(value?: string): string | undefined {
  const next = value?.trim();
  return next ? next : undefined;
}

export function hasActiveLiveFilters(filters: LiveEventFilters): boolean {
  return Boolean(
    normalizeFilterValue(filters.serialNumber) ||
      normalizeFilterValue(filters.eventType) ||
      normalizeFilterValue(filters.keyword)
  );
}

export function filterLiveEvents(
  events: DashboardEvent[],
  filters: LiveEventFilters
): DashboardEvent[] {
  const serialNumber = normalizeFilterValue(filters.serialNumber);
  const eventType = normalizeFilterValue(filters.eventType);
  const keyword = normalizeFilterValue(filters.keyword)?.toLowerCase();

  if (!serialNumber && !eventType && !keyword) {
    return events;
  }

  return events.filter((event) => {
    if (serialNumber && event.serialNumber !== serialNumber) {
      return false;
    }

    if (eventType && event.type !== eventType) {
      return false;
    }

    if (!keyword) {
      return true;
    }

    return (
      event.topic.toLowerCase().includes(keyword) ||
      event.summary.toLowerCase().includes(keyword)
    );
  });
}
