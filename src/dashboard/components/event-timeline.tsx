import { Card, Timeline } from "antd";
import type { DashboardEvent } from "../types.js";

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

interface EventTimelineProps {
  events: DashboardEvent[];
}

function formatBeijingTime(timestamp: string) {
  return beijingTimeFormatter
    .format(new Date(timestamp))
    .replace(/\//g, "-");
}

export function EventTimeline({ events }: EventTimelineProps) {
  return (
    <Card title="Recent Events" className="dashboard-card">
      <Timeline
        items={
          events.length > 0
            ? events.map((event) => ({
                children: `${formatBeijingTime(event.timestamp)} [${event.serialNumber}] ${event.summary}`
              }))
            : [
                {
                  children: "Waiting for simulator events"
                }
              ]
        }
      />
    </Card>
  );
}
