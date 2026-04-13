import { Layout, Spin, Typography } from "antd";
import { useEffect, useState } from "react";
import {
  connectDashboardSocket,
  fetchAgvs,
  fetchEvents,
  fetchHealth
} from "./api.js";
import { AgvDetail } from "./components/agv-detail.js";
import { AgvTable } from "./components/agv-table.js";
import { EventTimeline } from "./components/event-timeline.js";
import { StatusBar } from "./components/status-bar.js";
import type {
  DashboardAgvSummary,
  DashboardEvent,
  DashboardHealth,
  DashboardSocketMessage
} from "./types.js";

const { Header, Content } = Layout;
const { Title, Paragraph } = Typography;

export default function App() {
  const [health, setHealth] = useState<DashboardHealth | null>(null);
  const [agvs, setAgvs] = useState<DashboardAgvSummary[]>([]);
  const [events, setEvents] = useState<DashboardEvent[]>([]);
  const [selectedSerialNumber, setSelectedSerialNumber] = useState<string>();

  useEffect(() => {
    let mounted = true;

    async function load() {
      const [nextHealth, nextAgvs, nextEvents] = await Promise.all([
        fetchHealth(),
        fetchAgvs(),
        fetchEvents()
      ]);

      if (!mounted) {
        return;
      }

      setHealth(nextHealth);
      setAgvs(nextAgvs);
      setEvents(nextEvents);
      setSelectedSerialNumber((current) => current ?? nextAgvs[0]?.serialNumber);
    }

    void load();

    const socket = connectDashboardSocket((message: DashboardSocketMessage) => {
      if (message.type === "agv.snapshot") {
        const snapshot = message.payload as DashboardAgvSummary;
        setAgvs((current) => {
          const next = current.filter(
            (item) => item.serialNumber !== snapshot.serialNumber
          );
          return [...next, snapshot].sort((a, b) =>
            a.serialNumber.localeCompare(b.serialNumber)
          );
        });
        return;
      }

      if (message.type === "sim.event") {
        const event = message.payload as DashboardEvent;
        setEvents((current) => [event, ...current].slice(0, 200));
      }
    });

    return () => {
      mounted = false;
      socket.close();
    };
  }, []);

  const selectedAgv = agvs.find(
    (agv) => agv.serialNumber === selectedSerialNumber
  );

  if (!health) {
    return <Spin fullscreen tip="Loading dashboard..." />;
  }

  return (
    <Layout className="dashboard-layout">
      <Header className="dashboard-header">
        <div>
          <Title level={3} className="dashboard-title">
            VDA5050 Simulator Dashboard
          </Title>
          <Paragraph className="dashboard-subtitle">
            Multi-AGV monitoring console built with Ant Design
          </Paragraph>
        </div>
      </Header>
      <Content className="dashboard-content">
        <StatusBar
          brokerUrl={health.brokerUrl}
          agvCount={agvs.length}
          drivingCount={agvs.filter((agv) => agv.driving).length}
          errorCount={agvs.reduce((sum, agv) => sum + agv.errorCount, 0)}
        />
        <div className="dashboard-main">
          <AgvTable
            agvs={agvs}
            selectedSerialNumber={selectedSerialNumber}
            onSelect={(agv) => setSelectedSerialNumber(agv.serialNumber)}
          />
          <AgvDetail agv={selectedAgv} />
        </div>
        <EventTimeline events={events} />
      </Content>
    </Layout>
  );
}
