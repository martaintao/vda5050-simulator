import { Card, Col, Row, Statistic } from "antd";

interface StatusBarProps {
  brokerUrl: string;
  agvCount: number;
  drivingCount: number;
  errorCount: number;
}

export function StatusBar({
  brokerUrl,
  agvCount,
  drivingCount,
  errorCount
}: StatusBarProps) {
  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={12} lg={6}>
        <Card className="dashboard-card">
          <Statistic title="Broker" value={brokerUrl} />
        </Card>
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <Card className="dashboard-card">
          <Statistic title="AGV Count" value={agvCount} />
        </Card>
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <Card className="dashboard-card">
          <Statistic title="Driving" value={drivingCount} />
        </Card>
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <Card className="dashboard-card">
          <Statistic title="Errors" value={errorCount} />
        </Card>
      </Col>
    </Row>
  );
}
