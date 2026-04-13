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

export interface DashboardAgvDetail extends DashboardAgvSummary {
  nodeStates: Array<{ nodeId: string; sequenceId: number; released: boolean }>;
  edgeStates: Array<{ edgeId: string; sequenceId: number; released: boolean }>;
  actionStates: Array<{
    actionId: string;
    actionType: string;
    actionStatus: string;
  }>;
  errors: Array<{
    errorType: string;
    errorDescription: string;
    errorLevel: "WARNING" | "FATAL";
    errorReferences?: Array<{
      referenceKey: string;
      referenceValue: string;
    }>;
  }>;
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
  payload: DashboardAgvDetail | DashboardEvent;
}

export interface HistoryQueryResult<T> {
  total: number;
  items: T[];
}
