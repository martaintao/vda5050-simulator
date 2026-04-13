export interface AgvSummary {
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

export interface DashboardStoreListener {
  onAgvUpdate?(snapshot: AgvSummary): void;
  onEvent?(event: DashboardEvent): void;
}
