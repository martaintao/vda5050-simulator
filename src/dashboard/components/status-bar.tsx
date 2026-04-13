import { Card, Col, Row, Statistic, Tag } from "antd";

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
    <Row gutter={[12, 12]}>
      <Col xs={24} sm={12} lg={6}>
        <Card className="dashboard-card dashboard-summary-card">
          <Statistic
            title="Broker"
            value={brokerUrl}
            valueStyle={{ fontSize: 16 }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <Card className="dashboard-card dashboard-summary-card">
          <Statistic title="AGV Count" value={agvCount} />
        </Card>
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <Card className="dashboard-card dashboard-summary-card">
          <Statistic title="Driving" value={drivingCount} />
        </Card>
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <Card className="dashboard-card dashboard-summary-card">
          <div className="dashboard-summary-row">
            <Statistic title="Errors" value={errorCount} />
            <Tag color={errorCount > 0 ? "error" : "success"}>
              {errorCount > 0 ? "ATTENTION" : "HEALTHY"}
            </Tag>
          </div>
        </Card>
      </Col>
    </Row>
  );
}
