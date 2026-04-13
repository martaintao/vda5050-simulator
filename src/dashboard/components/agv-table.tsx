import { Card, Table, Tag } from "antd";
import type { DashboardAgvSummary } from "../types.js";

interface AgvTableProps {
  agvs: DashboardAgvSummary[];
  selectedSerialNumber?: string;
  onSelect: (agv: DashboardAgvSummary) => void;
}

export function AgvTable({
  agvs,
  selectedSerialNumber,
  onSelect
}: AgvTableProps) {
  return (
    <Card title="AGV List" className="dashboard-card">
      <Table
        rowKey="serialNumber"
        dataSource={agvs}
        pagination={false}
        rowSelection={{
          type: "radio",
          selectedRowKeys: selectedSerialNumber ? [selectedSerialNumber] : [],
          onChange: (keys) => {
            const selected = agvs.find((agv) => agv.serialNumber === keys[0]);
            if (selected) {
              onSelect(selected);
            }
          }
        }}
        columns={[
          {
            title: "Serial",
            dataIndex: "serialNumber"
          },
          {
            title: "Connection",
            dataIndex: "connected",
            render: (connected: boolean) =>
              connected ? <Tag color="success">ONLINE</Tag> : <Tag>OFFLINE</Tag>
          },
          {
            title: "Driving",
            dataIndex: "driving",
            render: (driving: boolean) =>
              driving ? <Tag color="processing">RUNNING</Tag> : <Tag>IDLE</Tag>
          },
          {
            title: "Order",
            dataIndex: "orderId"
          },
          {
            title: "Last Node",
            dataIndex: "lastNodeId"
          },
          {
            title: "Errors",
            dataIndex: "errorCount"
          }
        ]}
      />
    </Card>
  );
}
