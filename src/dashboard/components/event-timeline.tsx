import { Card, Timeline } from "antd";
import type { DashboardEvent } from "../types.js";

interface EventTimelineProps {
  events: DashboardEvent[];
}

export function EventTimeline({ events }: EventTimelineProps) {
  return (
    <Card title="Recent Events" className="dashboard-card">
      <Timeline
        items={
          events.length > 0
            ? events.map((event) => ({
                children: `${event.timestamp} [${event.serialNumber}] ${event.summary}`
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
