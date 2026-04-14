# Events Live/History Tabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the `Events` page into `实时监控` and `历史查询` tabs so realtime monitoring stays websocket-driven and unpaginated while history querying remains server-paginated and isolated from live updates.

**Architecture:** Keep the top-level `Dashboard / Events` navigation unchanged and decompose the current `EventsPage` into focused units: shared event table helpers, a derived-state live panel, and a request-driven history panel. Reuse the existing `/api/events`, websocket stream, and `/api/history/events` APIs, while moving history pagination and live filtering into separate state containers so the two modes never overwrite each other.

**Tech Stack:** React 19, TypeScript, Ant Design 5, Vitest, Vite

---

## File Structure

- Modify: `src/dashboard/components/events-page.tsx`
  - Replace the single mixed page with tabbed composition.
- Create: `src/dashboard/components/live-events-panel.tsx`
  - Render realtime filters and an unpaginated table from in-memory events.
- Create: `src/dashboard/components/history-events-panel.tsx`
  - Render historical filters, perform `/api/history/events` requests, and manage server pagination.
- Create: `src/dashboard/components/events-table.tsx`
  - Hold shared columns, row key, and table shell used by both tabs.
- Create: `src/dashboard/components/events-table-helpers.tsx`
  - Hold shared formatting and tag-color helpers for event rows.
- Create: `src/dashboard/components/live-events-state.ts`
  - Hold pure filtering helpers for realtime events.
- Create: `src/dashboard/components/history-events-state.ts`
  - Hold pure helpers for history query params and pagination offsets.
- Modify: `src/dashboard/api.ts`
  - Make history fetch calls ergonomic for paginated requests.
- Modify: `src/dashboard/styles.css`
  - Add tab/panel layout rules so the table scroll remains inside the events page.
- Create: `tests/dashboard/live-events-state.test.ts`
  - Verify realtime filtering behavior.
- Create: `tests/dashboard/history-events-state.test.ts`
  - Verify history request param / pagination derivation.

### Task 1: Extract Shared Event Table Helpers

**Files:**
- Create: `src/dashboard/components/events-table-helpers.tsx`
- Create: `src/dashboard/components/events-table.tsx`
- Modify: `src/dashboard/components/events-page.tsx`
- Test: `npm run build:dashboard`

- [ ] **Step 1: Write the failing integration expectation by compiling against the new helper API**

Create `src/dashboard/components/events-table-helpers.tsx` and `src/dashboard/components/events-table.tsx` imports inside `src/dashboard/components/events-page.tsx` before their implementations exist:

```tsx
import { EventsTable } from "./events-table.js";
import { formatBeijingTime } from "./events-table-helpers.js";
```

Expected result: TypeScript build should fail with module-not-found errors for the new files.

- [ ] **Step 2: Run build to verify it fails for the missing helpers**

Run: `npm run build:dashboard`
Expected: FAIL with errors similar to `Cannot find module './events-table.js'`.

- [ ] **Step 3: Write the minimal shared helper implementation**

Create `src/dashboard/components/events-table-helpers.tsx`:

```tsx
import { Tag } from "antd";

const beijingTimeFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
});

export function formatBeijingTime(timestamp: string) {
  return beijingTimeFormatter.format(new Date(timestamp)).replace(/\//g, "-");
}

export function eventTagColor(type: string) {
  switch (type) {
    case "connection":
      return "gold";
    case "state":
      return "processing";
    case "order":
      return "purple";
    case "instantActions":
      return "cyan";
    case "factsheet":
      return "geekblue";
    default:
      return "default";
  }
}

export function renderEventTypeTag(value: string) {
  return <Tag color={eventTagColor(value)}>{value}</Tag>;
}
```

Create `src/dashboard/components/events-table.tsx`:

```tsx
import { Table } from "antd";
import type { DashboardEvent } from "../types.js";
import { formatBeijingTime, renderEventTypeTag } from "./events-table-helpers.js";

interface EventsTableProps {
  events: DashboardEvent[];
  scrollY: string;
  pagination:
    | false
    | {
        current: number;
        pageSize: number;
        total: number;
        onChange: (page: number, pageSize: number) => void;
        showSizeChanger?: boolean;
      };
  loading?: boolean;
}

export function EventsTable({
  events,
  scrollY,
  pagination,
  loading = false
}: EventsTableProps) {
  return (
    <Table
      rowKey={(event) =>
        `${event.timestamp}-${event.serialNumber}-${event.topic}-${event.summary}`
      }
      loading={loading}
      pagination={pagination}
      scroll={{ y: scrollY }}
      dataSource={events}
      columns={[
        {
          title: "Time",
          dataIndex: "timestamp",
          width: 220,
          render: (value: string) => formatBeijingTime(value)
        },
        {
          title: "AGV",
          dataIndex: "serialNumber",
          width: 120
        },
        {
          title: "Type",
          dataIndex: "type",
          width: 140,
          render: renderEventTypeTag
        },
        {
          title: "Topic",
          dataIndex: "topic"
        },
        {
          title: "Summary",
          dataIndex: "summary"
        }
      ]}
    />
  );
}
```

- [ ] **Step 4: Replace inline table logic in `EventsPage` with the shared table**

Update `src/dashboard/components/events-page.tsx` so it no longer defines local time formatting or event tag helpers and instead renders:

```tsx
<EventsTable
  events={historyEvents}
  pagination={false}
  scrollY={tableScrollY}
/>
```

- [ ] **Step 5: Run build to verify the helper extraction passes**

Run: `npm run build:dashboard`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/dashboard/components/events-page.tsx src/dashboard/components/events-table.tsx src/dashboard/components/events-table-helpers.tsx
git commit -m "refactor: extract shared events table"
```

### Task 2: Implement Realtime Filtering as Pure Derived State

**Files:**
- Create: `src/dashboard/components/live-events-state.ts`
- Create: `src/dashboard/components/live-events-panel.tsx`
- Create: `tests/dashboard/live-events-state.test.ts`
- Modify: `src/dashboard/components/events-page.tsx`
- Test: `tests/dashboard/live-events-state.test.ts`

- [ ] **Step 1: Write the failing realtime filtering tests**

Create `tests/dashboard/live-events-state.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  filterLiveEvents,
  hasActiveLiveFilters
} from "../../src/dashboard/components/live-events-state.js";
import type { DashboardEvent } from "../../src/dashboard/types.js";

function makeEvent(
  overrides: Partial<DashboardEvent> = {}
): DashboardEvent {
  return {
    type: "state",
    topic: "uagv/v2/Demo/AGV-001/state",
    serialNumber: "AGV-001",
    timestamp: "2026-04-13T00:00:00.000Z",
    summary: "state published",
    ...overrides
  };
}

describe("live events state", () => {
  it("detects active live filters", () => {
    expect(hasActiveLiveFilters({})).toBe(false);
    expect(hasActiveLiveFilters({ keyword: "state" })).toBe(true);
  });

  it("filters by serial number and type", () => {
    const result = filterLiveEvents(
      [
        makeEvent(),
        makeEvent({ serialNumber: "AGV-002", type: "connection" })
      ],
      { serialNumber: "AGV-002", eventType: "connection" }
    );

    expect(result).toHaveLength(1);
    expect(result[0]?.serialNumber).toBe("AGV-002");
  });

  it("matches keyword against topic and summary case-insensitively", () => {
    const result = filterLiveEvents(
      [makeEvent({ summary: "Order accepted" })],
      { keyword: "accepted" }
    );

    expect(result).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run the new realtime test to verify it fails**

Run: `npm run test:run -- tests/dashboard/live-events-state.test.ts`
Expected: FAIL with `Cannot find module '../../src/dashboard/components/live-events-state.js'`

- [ ] **Step 3: Write the minimal filtering state helpers**

Create `src/dashboard/components/live-events-state.ts`:

```ts
import type { DashboardEvent } from "../types.js";

export interface LiveEventFilters {
  serialNumber?: string;
  eventType?: string;
  keyword?: string;
}

export function hasActiveLiveFilters(filters: LiveEventFilters): boolean {
  return Boolean(filters.serialNumber || filters.eventType || filters.keyword?.trim());
}

export function filterLiveEvents(
  events: DashboardEvent[],
  filters: LiveEventFilters
): DashboardEvent[] {
  const keyword = filters.keyword?.trim().toLowerCase();

  return events.filter((event) => {
    if (filters.serialNumber && event.serialNumber !== filters.serialNumber) {
      return false;
    }

    if (filters.eventType && event.type !== filters.eventType) {
      return false;
    }

    if (
      keyword &&
      !`${event.topic} ${event.summary}`.toLowerCase().includes(keyword)
    ) {
      return false;
    }

    return true;
  });
}
```

- [ ] **Step 4: Build the realtime tab panel with derived display data**

Create `src/dashboard/components/live-events-panel.tsx`:

```tsx
import { Button, Card, Input, Select, Space, Tag } from "antd";
import { useMemo, useState } from "react";
import type { DashboardEvent } from "../types.js";
import { EventsTable } from "./events-table.js";
import { filterLiveEvents, hasActiveLiveFilters } from "./live-events-state.js";

interface LiveEventsPanelProps {
  events: DashboardEvent[];
  agvOptions: Array<{ label: string; value: string }>;
}

const eventTypeOptions = [
  { label: "connection", value: "connection" },
  { label: "order", value: "order" },
  { label: "instantActions", value: "instantActions" },
  { label: "state", value: "state" },
  { label: "factsheet", value: "factsheet" }
];

export function LiveEventsPanel({
  events,
  agvOptions
}: LiveEventsPanelProps) {
  const [serialNumber, setSerialNumber] = useState<string>();
  const [eventType, setEventType] = useState<string>();
  const [keyword, setKeyword] = useState("");

  const filters = { serialNumber, eventType, keyword };
  const filteredEvents = useMemo(
    () => filterLiveEvents(events, filters),
    [eventType, events, keyword, serialNumber]
  );

  return (
    <div className="dashboard-events-panel">
      <div className="dashboard-page-heading">
        <div>
          <h3 className="dashboard-panel-title">实时监控</h3>
          <p className="dashboard-panel-copy">Realtime websocket event stream.</p>
        </div>
        <Tag color="processing">{filteredEvents.length} events</Tag>
      </div>
      <Card className="dashboard-card dashboard-events-card">
        <Space wrap>
          <Select
            allowClear
            placeholder="Select AGV"
            style={{ width: 180 }}
            options={agvOptions}
            value={serialNumber}
            onChange={setSerialNumber}
          />
          <Select
            allowClear
            placeholder="Select Type"
            style={{ width: 180 }}
            options={eventTypeOptions}
            value={eventType}
            onChange={setEventType}
          />
          <Input
            allowClear
            placeholder="Search topic or summary"
            style={{ width: 220 }}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <Button
            onClick={() => {
              setSerialNumber(undefined);
              setEventType(undefined);
              setKeyword("");
            }}
            disabled={!hasActiveLiveFilters(filters)}
          >
            Clear
          </Button>
        </Space>
      </Card>
      <Card className="dashboard-card dashboard-events-card dashboard-events-table-card">
        <EventsTable
          events={filteredEvents}
          pagination={false}
          scrollY="calc(100vh - 420px)"
        />
      </Card>
    </div>
  );
}
```

- [ ] **Step 5: Replace the old mixed state in `EventsPage` with the realtime panel placeholder**

Update `src/dashboard/components/events-page.tsx` to render:

```tsx
<LiveEventsPanel events={events} agvOptions={agvOptions} />
```

This temporary step is acceptable before the history panel exists.

- [ ] **Step 6: Run the realtime test to verify it passes**

Run: `npm run test:run -- tests/dashboard/live-events-state.test.ts`
Expected: PASS

- [ ] **Step 7: Run build to verify the new panel compiles**

Run: `npm run build:dashboard`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add src/dashboard/components/events-page.tsx src/dashboard/components/live-events-panel.tsx src/dashboard/components/live-events-state.ts tests/dashboard/live-events-state.test.ts
git commit -m "feat: add live events monitoring tab content"
```

### Task 3: Implement History Query State and Server Pagination

**Files:**
- Create: `src/dashboard/components/history-events-state.ts`
- Create: `src/dashboard/components/history-events-panel.tsx`
- Create: `tests/dashboard/history-events-state.test.ts`
- Modify: `src/dashboard/api.ts`
- Test: `tests/dashboard/history-events-state.test.ts`

- [ ] **Step 1: Write the failing pagination/query helper tests**

Create `tests/dashboard/history-events-state.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  buildHistoryQueryParams,
  paginationToOffset
} from "../../src/dashboard/components/history-events-state.js";

describe("history events state", () => {
  it("builds params without empty fields", () => {
    expect(
      buildHistoryQueryParams({
        serialNumber: "AGV-001",
        eventType: undefined,
        page: 1,
        pageSize: 50
      })
    ).toEqual({
      serialNumber: "AGV-001",
      limit: 50,
      offset: 0
    });
  });

  it("converts page and page size into offset", () => {
    expect(paginationToOffset(3, 50)).toBe(100);
  });
});
```

- [ ] **Step 2: Run the history helper test to verify it fails**

Run: `npm run test:run -- tests/dashboard/history-events-state.test.ts`
Expected: FAIL with `Cannot find module '../../src/dashboard/components/history-events-state.js'`

- [ ] **Step 3: Write the minimal history state helpers**

Create `src/dashboard/components/history-events-state.ts`:

```ts
export interface HistoryEventFilters {
  serialNumber?: string;
  eventType?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export function paginationToOffset(page: number, pageSize: number): number {
  return (page - 1) * pageSize;
}

export function buildHistoryQueryParams(filters: HistoryEventFilters) {
  return {
    serialNumber: filters.serialNumber,
    type: filters.eventType,
    from: filters.from,
    to: filters.to,
    limit: filters.pageSize,
    offset: paginationToOffset(filters.page, filters.pageSize)
  };
}
```

- [ ] **Step 4: Update the API helper to accept paginated history calls cleanly**

Adjust `src/dashboard/api.ts` to keep the existing transport but expose stable typing for paginated requests:

```ts
export interface FetchHistoryEventsParams {
  serialNumber?: string;
  type?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export function fetchHistoryEvents(params: FetchHistoryEventsParams) {
  const search = new URLSearchParams();
  if (params.serialNumber) search.set("serialNumber", params.serialNumber);
  if (params.type) search.set("type", params.type);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  if (params.offset !== undefined) search.set("offset", String(params.offset));

  return fetchJson<HistoryQueryResult<DashboardEvent>>(
    `/api/history/events?${search.toString()}`
  );
}
```

- [ ] **Step 5: Build the history panel with isolated request state**

Create `src/dashboard/components/history-events-panel.tsx`:

```tsx
import { Button, Card, DatePicker, message, Select, Space, Tag } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useState } from "react";
import { fetchHistoryEvents } from "../api.js";
import type { DashboardEvent } from "../types.js";
import { EventsTable } from "./events-table.js";
import {
  buildHistoryQueryParams,
  type HistoryEventFilters
} from "./history-events-state.js";

interface HistoryEventsPanelProps {
  agvOptions: Array<{ label: string; value: string }>;
}

const defaultPageSize = 50;
const eventTypeOptions = [
  { label: "connection", value: "connection" },
  { label: "order", value: "order" },
  { label: "instantActions", value: "instantActions" },
  { label: "state", value: "state" },
  { label: "factsheet", value: "factsheet" }
];

export function HistoryEventsPanel({
  agvOptions
}: HistoryEventsPanelProps) {
  const [serialNumber, setSerialNumber] = useState<string>();
  const [eventType, setEventType] = useState<string>();
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [rows, setRows] = useState<DashboardEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [loading, setLoading] = useState(false);

  async function load(nextPage = page, nextPageSize = pageSize) {
    setLoading(true);

    try {
      const result = await fetchHistoryEvents(
        buildHistoryQueryParams({
          serialNumber,
          eventType,
          from: range?.[0]?.toISOString(),
          to: range?.[1]?.toISOString(),
          page: nextPage,
          pageSize: nextPageSize
        } satisfies HistoryEventFilters)
      );

      setRows(result.items);
      setTotal(result.total);
      setPage(nextPage);
      setPageSize(nextPageSize);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : "History query failed"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(1, defaultPageSize);
  }, []);

  return (
    <div className="dashboard-events-panel">
      <div className="dashboard-page-heading">
        <div>
          <h3 className="dashboard-panel-title">历史查询</h3>
          <p className="dashboard-panel-copy">SQLite-backed historical event search.</p>
        </div>
        <Tag color="default">{total} records</Tag>
      </div>
      <Card className="dashboard-card dashboard-events-card">
        <Space wrap>
          <Select
            allowClear
            placeholder="Select AGV"
            style={{ width: 180 }}
            options={agvOptions}
            value={serialNumber}
            onChange={setSerialNumber}
          />
          <Select
            allowClear
            placeholder="Select Type"
            style={{ width: 180 }}
            options={eventTypeOptions}
            value={eventType}
            onChange={setEventType}
          />
          <DatePicker.RangePicker
            showTime
            value={range}
            onChange={(value) =>
              setRange(value ? [value[0], value[1]] : null)
            }
          />
          <Button type="primary" onClick={() => void load(1, pageSize)}>
            Search
          </Button>
          <Button
            onClick={() => {
              setSerialNumber(undefined);
              setEventType(undefined);
              setRange(null);
              void load(1, defaultPageSize);
            }}
          >
            Reset
          </Button>
        </Space>
      </Card>
      <Card className="dashboard-card dashboard-events-card dashboard-events-table-card">
        <EventsTable
          events={rows}
          loading={loading}
          scrollY="calc(100vh - 420px)"
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            onChange: (nextPage, nextPageSize) =>
              void load(nextPage, nextPageSize)
          }}
        />
      </Card>
    </div>
  );
}
```

Note: If `dayjs` is not already available through Ant Design’s bundled types in this repo, replace the explicit import with the looser `[Dayjs, Dayjs]` inference pattern already accepted by the local build.

- [ ] **Step 6: Run the history helper test to verify it passes**

Run: `npm run test:run -- tests/dashboard/history-events-state.test.ts`
Expected: PASS

- [ ] **Step 7: Run build to verify the history panel compiles**

Run: `npm run build:dashboard`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add src/dashboard/api.ts src/dashboard/components/history-events-panel.tsx src/dashboard/components/history-events-state.ts tests/dashboard/history-events-state.test.ts
git commit -m "feat: add paginated history events panel"
```

### Task 4: Compose the Tabs and Finish Layout Isolation

**Files:**
- Modify: `src/dashboard/components/events-page.tsx`
- Modify: `src/dashboard/styles.css`
- Test: `npm run test:run -- tests/dashboard/live-events-state.test.ts tests/dashboard/history-events-state.test.ts`

- [ ] **Step 1: Write the failing composition change by importing both panels and `Tabs`**

Update `src/dashboard/components/events-page.tsx` to import:

```tsx
import { Tabs } from "antd";
import { HistoryEventsPanel } from "./history-events-panel.js";
import { LiveEventsPanel } from "./live-events-panel.js";
```

Expected result: build should fail until the old mixed implementation is removed and replaced with tab composition.

- [ ] **Step 2: Run build to verify the in-progress composition fails**

Run: `npm run build:dashboard`
Expected: FAIL with duplicate state / unused import / mismatched JSX until the file is fully rewritten.

- [ ] **Step 3: Rewrite `EventsPage` as tab composition**

Replace the current page body in `src/dashboard/components/events-page.tsx` with:

```tsx
import { Tabs, Tag, Typography } from "antd";
import type { DashboardEvent } from "../types.js";
import { HistoryEventsPanel } from "./history-events-panel.js";
import { LiveEventsPanel } from "./live-events-panel.js";

const { Title, Paragraph } = Typography;

interface EventsPageProps {
  events: DashboardEvent[];
  agvOptions: Array<{ label: string; value: string }>;
}

export function EventsPage({ events, agvOptions }: EventsPageProps) {
  return (
    <div className="dashboard-events-page">
      <div className="dashboard-page-heading">
        <div>
          <Title level={3}>Events</Title>
          <Paragraph>
            Switch between live event monitoring and paginated historical lookup.
          </Paragraph>
        </div>
        <Tag color="processing">{events.length} live buffered</Tag>
      </div>
      <Tabs
        className="dashboard-events-tabs"
        items={[
          {
            key: "live",
            label: "实时监控",
            children: <LiveEventsPanel events={events} agvOptions={agvOptions} />
          },
          {
            key: "history",
            label: "历史查询",
            children: <HistoryEventsPanel agvOptions={agvOptions} />
          }
        ]}
      />
    </div>
  );
}
```

- [ ] **Step 4: Tighten the styles so tabs and tables stay within the viewport**

Add or update the following rules in `src/dashboard/styles.css`:

```css
.dashboard-events-page {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 16px;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.dashboard-events-tabs,
.dashboard-events-tabs .ant-tabs-content-holder,
.dashboard-events-tabs .ant-tabs-content,
.dashboard-events-tabs .ant-tabs-tabpane {
  min-height: 0;
  height: 100%;
}

.dashboard-events-panel {
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
  gap: 16px;
  height: 100%;
  min-height: 0;
}

.dashboard-panel-title,
.dashboard-panel-copy {
  margin: 0;
}

.dashboard-events-table-card,
.dashboard-events-table-card .ant-card-body,
.dashboard-events-table-card .ant-table-wrapper {
  min-height: 0;
  height: 100%;
}
```

- [ ] **Step 5: Run focused tests for both state modules**

Run: `npm run test:run -- tests/dashboard/live-events-state.test.ts tests/dashboard/history-events-state.test.ts`
Expected: PASS

- [ ] **Step 6: Run dashboard build for final UI verification**

Run: `npm run build:dashboard`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/dashboard/components/events-page.tsx src/dashboard/styles.css
git commit -m "feat: split events page into live and history tabs"
```

## Self-Review

- Spec coverage:
  - `实时监控` tab: Task 2 and Task 4
  - `历史查询` tab with server pagination: Task 3 and Task 4
  - Shared table reuse and layout stability: Task 1 and Task 4
  - Testing and state isolation: Tasks 2, 3, and 4
- Placeholder scan:
  - Removed generic “add tests later” language and included exact files, commands, and code skeletons.
- Type consistency:
  - Shared on `DashboardEvent`, `fetchHistoryEvents`, `EventsTable`, `LiveEventFilters`, and `HistoryEventFilters`.
