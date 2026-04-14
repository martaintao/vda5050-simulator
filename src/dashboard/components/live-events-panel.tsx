import { Button, Card, Input, Select, Space, Tag } from "antd";
import { useState } from "react";
import type { DashboardEvent } from "../types.js";
import { EventsTable } from "./events-table.js";
import {
  filterLiveEvents,
  hasActiveLiveFilters
} from "./live-events-state.js";

const eventTypeOptions = [
  { label: "connection", value: "connection" },
  { label: "order", value: "order" },
  { label: "instantActions", value: "instantActions" },
  { label: "state", value: "state" },
  { label: "factsheet", value: "factsheet" }
];

interface LiveEventsPanelProps {
  events: DashboardEvent[];
  agvOptions: Array<{ label: string; value: string }>;
}

export function LiveEventsPanel({
  events,
  agvOptions
}: LiveEventsPanelProps) {
  const [serialNumber, setSerialNumber] = useState<string>();
  const [eventType, setEventType] = useState<string>();
  const [keyword, setKeyword] = useState("");

  const filters = { serialNumber, eventType, keyword };
  const filteredEvents = filterLiveEvents(events, filters);
  const tableScrollY = hasActiveLiveFilters(filters)
    ? "calc(100vh - 400px)"
    : "calc(100vh - 380px)";

  function handleClear() {
    setSerialNumber(undefined);
    setEventType(undefined);
    setKeyword("");
  }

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
            allowClear
            placeholder="Search topic or summary"
            style={{ width: 240 }}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <Button onClick={handleClear}>Clear</Button>
          <Tag color="processing">{filteredEvents.length} live events</Tag>
        </Space>
      </Card>
      <Card className="dashboard-card dashboard-events-card dashboard-events-table-card">
        <EventsTable
          events={filteredEvents}
          pagination={false}
          scrollY={tableScrollY}
        />
      </Card>
    </>
  );
}
