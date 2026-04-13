export interface DashboardAgvSummary {
  manufacturer: string;
  serialNumber: string;
  connected: boolean;
  driving: boolean;
  paused: boolean;
  orderId: string;
  orderUpdateId: number;
  lastNodeId: string;
  position: {
    x: number;
    y: number;
    theta: number;
    mapId: string;
  };
  errorCount: number;
}

export interface DashboardEvent {
  type: string;
  topic: string;
  serialNumber: string;
  timestamp: string;
  summary: string;
}

export interface DashboardHealth {
  status: string;
  brokerUrl: string;
  agvCount: number;
}

export interface DashboardSocketMessage {
  type: "agv.snapshot" | "sim.event";
  payload: DashboardAgvSummary | DashboardEvent;
}
