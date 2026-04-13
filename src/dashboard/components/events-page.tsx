import { Button, Card, DatePicker, Select, Space, Table, Tag, Typography } from "antd";
import { useEffect, useState } from "react";
import { fetchHistoryEvents } from "../api.js";
import type { DashboardEvent } from "../types.js";

const { Title, Paragraph } = Typography;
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

interface EventsPageProps {
  events: DashboardEvent[];
  agvOptions: Array<{ label: string; value: string }>;
}

function formatBeijingTime(timestamp: string) {
  return beijingTimeFormatter
    .format(new Date(timestamp))
    .replace(/\//g, "-");
}

function eventTagColor(type: string) {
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

export function EventsPage({ events, agvOptions }: EventsPageProps) {
  const [serialNumber, setSerialNumber] = useState<string>();
  const [eventType, setEventType] = useState<string>();
  const [historyEvents, setHistoryEvents] = useState<DashboardEvent[]>(events);

  useEffect(() => {
    setHistoryEvents(events);
  }, [events]);

  async function handleSearch() {
    const result = await fetchHistoryEvents({
      serialNumber,
      type: eventType,
      limit: 200
    });
    setHistoryEvents(result.items);
  }

  function handleReset() {
    setSerialNumber(undefined);
    setEventType(undefined);
    setHistoryEvents(events);
  }

  return (
    <div className="dashboard-events-page">
      <div className="dashboard-page-heading">
        <div>
          <Title level={3}>Recent Events</Title>
          <Paragraph>
            Realtime protocol event stream for orders, instant actions, state and
            connection changes.
          </Paragraph>
        </div>
        <Tag color="processing">{historyEvents.length} events</Tag>
      </div>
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
            options={[
              { label: "connection", value: "connection" },
              { label: "order", value: "order" },
              { label: "instantActions", value: "instantActions" },
              { label: "state", value: "state" },
              { label: "factsheet", value: "factsheet" }
            ]}
            value={eventType}
            onChange={(value) => setEventType(value)}
          />
          <DatePicker.RangePicker showTime />
          <Button type="primary" onClick={() => void handleSearch()}>
            Search
          </Button>
          <Button onClick={handleReset}>Reset</Button>
        </Space>
      </Card>
      <Card className="dashboard-card dashboard-events-card">
        <Table
          rowKey={(event) =>
            `${event.timestamp}-${event.serialNumber}-${event.topic}-${event.summary}`
          }
          pagination={false}
          scroll={{ y: "calc(100vh - 250px)" }}
          dataSource={historyEvents}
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
              render: (value: string) => <Tag color={eventTagColor(value)}>{value}</Tag>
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
      </Card>
    </div>
  );
}
