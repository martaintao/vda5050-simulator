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
