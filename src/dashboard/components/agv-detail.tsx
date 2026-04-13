import { Card, Descriptions, Empty, Table, Tabs, Tag } from "antd";
import type { DashboardAgvDetail } from "../types.js";

interface AgvDetailProps {
  agv?: DashboardAgvDetail;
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
          {
            key: "nodes",
            label: "Nodes",
            children:
              agv.nodeStates.length > 0 ? (
                <Table
                  rowKey={(row) => `${row.nodeId}-${row.sequenceId}`}
                  pagination={false}
                  size="small"
                  dataSource={agv.nodeStates}
                  columns={[
                    { title: "Node", dataIndex: "nodeId" },
                    { title: "Seq", dataIndex: "sequenceId" },
                    {
                      title: "Released",
                      dataIndex: "released",
                      render: (value: boolean) =>
                        value ? <Tag color="success">YES</Tag> : <Tag>NO</Tag>
                    }
                  ]}
                />
              ) : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No node states" />
              )
          },
          {
            key: "edges",
            label: "Edges",
            children:
              agv.edgeStates.length > 0 ? (
                <Table
                  rowKey={(row) => `${row.edgeId}-${row.sequenceId}`}
                  pagination={false}
                  size="small"
                  dataSource={agv.edgeStates}
                  columns={[
                    { title: "Edge", dataIndex: "edgeId" },
                    { title: "Seq", dataIndex: "sequenceId" },
                    {
                      title: "Released",
                      dataIndex: "released",
                      render: (value: boolean) =>
                        value ? <Tag color="success">YES</Tag> : <Tag>NO</Tag>
                    }
                  ]}
                />
              ) : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No edge states" />
              )
          },
          {
            key: "actions",
            label: "Actions",
            children:
              agv.actionStates.length > 0 ? (
                <Table
                  rowKey={(row) => row.actionId}
                  pagination={false}
                  size="small"
                  dataSource={agv.actionStates}
                  columns={[
                    { title: "Action", dataIndex: "actionId" },
                    { title: "Type", dataIndex: "actionType" },
                    {
                      title: "Status",
                      dataIndex: "actionStatus",
                      render: (value: string) => <Tag color="processing">{value}</Tag>
                    }
                  ]}
                />
              ) : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No action states" />
              )
          },
          {
            key: "errors",
            label: "Errors",
            children:
              agv.errors.length > 0 ? (
                <Table
                  rowKey={(row, index) => `${row.errorType}-${index}`}
                  pagination={false}
                  size="small"
                  dataSource={agv.errors}
                  columns={[
                    { title: "Type", dataIndex: "errorType" },
                    {
                      title: "Level",
                      dataIndex: "errorLevel",
                      render: (value: string) => (
                        <Tag color={value === "FATAL" ? "error" : "warning"}>{value}</Tag>
                      )
                    },
                    { title: "Description", dataIndex: "errorDescription" }
                  ]}
                />
              ) : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No errors" />
              )
          }
        ]}
      />
    </Card>
  );
}
