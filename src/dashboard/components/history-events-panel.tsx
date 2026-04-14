import { Alert, Button, Card, Input, Select, Space, Tag } from "antd";
import { useEffect, useRef, useState } from "react";
import { fetchHistoryEvents } from "../api.js";
import type { DashboardEvent } from "../types.js";
import { EventsTable } from "./events-table.js";
import {
  buildHistoryQueryParams,
  type HistoryEventFilters
} from "./history-events-state.js";

const DEFAULT_PAGE_SIZE = 50;

const eventTypeOptions = [
  { label: "connection", value: "connection" },
  { label: "order", value: "order" },
  { label: "instantActions", value: "instantActions" },
  { label: "state", value: "state" },
  { label: "factsheet", value: "factsheet" }
];

interface HistoryEventsPanelProps {
  agvOptions: Array<{ label: string; value: string }>;
}

function toIsoDateTime(value: string): string | undefined {
  const next = value.trim();
  if (!next) {
    return undefined;
  }

  const date = new Date(next);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function HistoryEventsPanel({ agvOptions }: HistoryEventsPanelProps) {
  const [serialNumber, setSerialNumber] = useState<string>();
  const [eventType, setEventType] = useState<string>();
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [events, setEvents] = useState<DashboardEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [appliedFilters, setAppliedFilters] = useState<HistoryEventFilters>({
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE
  });
  const latestRequestRef = useRef(0);

  async function requestHistory(nextFilters: HistoryEventFilters) {
    const requestId = latestRequestRef.current + 1;
    latestRequestRef.current = requestId;
    setLoading(true);
    setError(undefined);

    try {
      const result = await fetchHistoryEvents(buildHistoryQueryParams(nextFilters));

      if (latestRequestRef.current !== requestId) {
        return;
      }

      setAppliedFilters(nextFilters);
      setEvents(result.items);
      setTotal(result.total);
    } catch (requestError) {
      if (latestRequestRef.current !== requestId) {
        return;
      }

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Failed to load history events"
      );
    } finally {
      if (latestRequestRef.current === requestId) {
        setLoading(false);
      }
    }
  }

  function createFilters(page: number, pageSize: number): HistoryEventFilters {
    return {
      serialNumber,
      eventType,
      from: toIsoDateTime(fromInput),
      to: toIsoDateTime(toInput),
      page,
      pageSize
    };
  }

  useEffect(() => {
    void requestHistory({
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE
    });
  }, []);

  function handleSearch() {
    void requestHistory(createFilters(1, appliedFilters.pageSize));
  }

  function handleReset() {
    setSerialNumber(undefined);
    setEventType(undefined);
    setFromInput("");
    setToInput("");
    void requestHistory({
      page: 1,
      pageSize: appliedFilters.pageSize
    });
  }

  function handlePaginationChange(page: number, pageSize: number) {
    void requestHistory({
      ...appliedFilters,
      page,
      pageSize
    });
  }

  const hasActiveFilters = Boolean(
    serialNumber || eventType || fromInput || toInput
  );
  const tableScrollY = hasActiveFilters
    ? "calc(100vh - 430px)"
    : "calc(100vh - 410px)";

  return (
    <>
      <Card className="dashboard-card dashboard-events-card">
        <Space wrap>
          <Select
            allowClear
            placeholder="Select AGV"
            style={{ width: 180 }}
            options={agvOptions}
            value={serialNumber}
            onChange={(value) => setSerialNumber(value)}
          />
          <Select
            allowClear
            placeholder="Select Type"
            style={{ width: 180 }}
            options={eventTypeOptions}
            value={eventType}
            onChange={(value) => setEventType(value)}
          />
          <Input
            type="datetime-local"
            placeholder="From"
            style={{ width: 220 }}
            value={fromInput}
            onChange={(event) => setFromInput(event.target.value)}
          />
          <Input
            type="datetime-local"
            placeholder="To"
            style={{ width: 220 }}
            value={toInput}
            onChange={(event) => setToInput(event.target.value)}
          />
          <Button type="primary" onClick={handleSearch}>
            Search
          </Button>
          <Button onClick={handleReset}>Reset</Button>
          <Tag color="processing">{total} history events</Tag>
        </Space>
        {error ? (
          <Alert
            showIcon
            type="error"
            message="History request failed"
            description={error}
            style={{ marginTop: 16 }}
          />
        ) : null}
      </Card>
      <Card className="dashboard-card dashboard-events-card dashboard-events-table-card">
        <EventsTable
          events={events}
          loading={loading}
          scrollY={tableScrollY}
          pagination={{
            current: appliedFilters.page,
            pageSize: appliedFilters.pageSize,
            total,
            onChange: handlePaginationChange,
            showSizeChanger: true
          }}
        />
      </Card>
    </>
  );
}
