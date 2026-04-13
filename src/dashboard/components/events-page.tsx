import { Card, Table, Tag, Typography } from "antd";
import type { DashboardEvent } from "../types.js";

const { Title, Paragraph } = Typography;

interface EventsPageProps {
  events: DashboardEvent[];
}

export function EventsPage({ events }: EventsPageProps) {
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
        <Tag color="processing">{events.length} events</Tag>
      </div>
      <Card className="dashboard-card dashboard-events-card">
        <Table
          rowKey={(event) =>
            `${event.timestamp}-${event.serialNumber}-${event.topic}-${event.summary}`
          }
          pagination={false}
          scroll={{ y: "calc(100vh - 250px)" }}
          dataSource={events}
          columns={[
            {
              title: "Time",
              dataIndex: "timestamp",
              width: 220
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
              render: (value: string) => <Tag>{value}</Tag>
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
