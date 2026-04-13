import { Card, Descriptions, Empty, Tabs } from "antd";
import type { DashboardAgvSummary } from "../types.js";

interface AgvDetailProps {
  agv?: DashboardAgvSummary;
}

export function AgvDetail({ agv }: AgvDetailProps) {
  if (!agv) {
    return (
      <Card title="AGV Detail" className="dashboard-card">
        <Empty description="Select an AGV" />
      </Card>
    );
  }

  return (
    <Card title="AGV Detail" className="dashboard-card">
      <Descriptions column={2} bordered size="small">
        <Descriptions.Item label="Serial">{agv.serialNumber}</Descriptions.Item>
        <Descriptions.Item label="Status">
          {agv.driving ? "Driving" : agv.paused ? "Paused" : "Idle"}
        </Descriptions.Item>
        <Descriptions.Item label="Order">{agv.orderId || "-"}</Descriptions.Item>
        <Descriptions.Item label="Last Node">{agv.lastNodeId || "-"}</Descriptions.Item>
        <Descriptions.Item label="Position">
          {agv.position.x.toFixed(2)}, {agv.position.y.toFixed(2)}
        </Descriptions.Item>
        <Descriptions.Item label="Map">{agv.position.mapId}</Descriptions.Item>
      </Descriptions>
      <Tabs
        style={{ marginTop: 16 }}
        items={[
          { key: "nodes", label: "Nodes", children: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No node states" /> },
          { key: "edges", label: "Edges", children: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No edge states" /> },
          { key: "actions", label: "Actions", children: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No action states" /> },
          {
            key: "errors",
            label: "Errors",
            children: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={agv.errorCount > 0 ? `${agv.errorCount} error(s)` : "No errors"}
              />
            )
          }
        ]}
      />
    </Card>
  );
}
