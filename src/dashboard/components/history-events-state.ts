import type { FetchHistoryEventsParams } from "../api.js";

export interface HistoryEventFilters {
  serialNumber?: string;
  eventType?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

function normalizeFilterValue(value?: string): string | undefined {
  const next = value?.trim();
  return next ? next : undefined;
}

export function paginationToOffset(page: number, pageSize: number): number {
  return (Math.max(page, 1) - 1) * pageSize;
}

export function buildHistoryQueryParams(
  filters: HistoryEventFilters
): FetchHistoryEventsParams {
  const serialNumber = normalizeFilterValue(filters.serialNumber);
  const eventType = normalizeFilterValue(filters.eventType);
  const from = normalizeFilterValue(filters.from);
  const to = normalizeFilterValue(filters.to);

  const params: FetchHistoryEventsParams = {
    limit: filters.pageSize,
    offset: paginationToOffset(filters.page, filters.pageSize)
  };

  if (serialNumber) {
    params.serialNumber = serialNumber;
  }
  if (eventType) {
    params.type = eventType;
  }
  if (from) {
    params.from = from;
  }
  if (to) {
    params.to = to;
  }

  return params;
}
