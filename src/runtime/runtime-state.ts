export interface RuntimeState {
  manufacturer: string;
  serialNumber: string;
  version: string;
  position: {
    x: number;
    y: number;
    theta: number;
    mapId: string;
  };
  orderId: string;
  orderUpdateId: number;
  lastNodeId: string;
  lastNodeSequenceId: number;
  paused: boolean;
  driving: boolean;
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

export function createInitialRuntimeState(
  manufacturer: string,
  serialNumber: string,
  version: string,
  position: {
    x: number;
    y: number;
    theta: number;
    mapId: string;
  }
): RuntimeState {
  return {
    manufacturer,
    serialNumber,
    version,
    position,
    orderId: "",
    orderUpdateId: 0,
    lastNodeId: "",
    lastNodeSequenceId: 0,
    paused: false,
    driving: false,
    nodeStates: [],
    edgeStates: [],
    actionStates: [],
    errors: []
  };
}
