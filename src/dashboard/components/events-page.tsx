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
          <Tag color="processing">VDA5050 EVENT HUB</Tag>
          <Title level={3}>Events</Title>
          <Paragraph>
            Monitor the live protocol stream and switch to historical queries
            without leaving the events workspace.
          </Paragraph>
        </div>
      </div>
      <Tabs
        className="dashboard-events-tabs"
        items={[
          {
            key: "live",
            label: "实时监控",
            children: (
              <div className="dashboard-events-tab-pane">
                <div className="dashboard-events-panel-shell">
                  <LiveEventsPanel events={events} agvOptions={agvOptions} />
                </div>
              </div>
            )
          },
          {
            key: "history",
            label: "历史查询",
            children: (
              <div className="dashboard-events-tab-pane">
                <div className="dashboard-events-panel-shell">
                  <HistoryEventsPanel agvOptions={agvOptions} />
                </div>
              </div>
            )
          }
        ]}
      />
    </div>
  );
}
