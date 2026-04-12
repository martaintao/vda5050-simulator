import { toIsoTimestamp } from "../../utils/time.js";

export interface InitialStateInput {
  headerId: number;
  version: string;
  manufacturer: string;
  serialNumber: string;
  timestamp?: string;
  orderId?: string;
  orderUpdateId?: number;
  lastNodeId?: string;
  lastNodeSequenceId?: number;
  driving?: boolean;
  paused?: boolean;
  nodeStates?: Array<{ nodeId: string; sequenceId: number; released: boolean }>;
  edgeStates?: Array<{ edgeId: string; sequenceId: number; released: boolean }>;
  actionStates?: Array<{
    actionId: string;
    actionType: string;
    actionStatus: string;
  }>;
  errors?: Array<{
    errorType: string;
    errorDescription: string;
    errorLevel: "WARNING" | "FATAL";
    errorReferences?: Array<{
      referenceKey: string;
      referenceValue: string;
    }>;
  }>;
  position?: {
    x: number;
    y: number;
    theta: number;
    mapId: string;
    positionInitialized?: boolean;
  };
}

export function buildInitialStateMessage(input: InitialStateInput) {
  return {
    headerId: input.headerId,
    timestamp: input.timestamp ?? toIsoTimestamp(),
    version: input.version,
    manufacturer: input.manufacturer,
    serialNumber: input.serialNumber,
    orderId: input.orderId ?? "",
    orderUpdateId: input.orderUpdateId ?? 0,
    lastNodeId: input.lastNodeId ?? "",
    lastNodeSequenceId: input.lastNodeSequenceId ?? 0,
    nodeStates: input.nodeStates ?? [],
    edgeStates: input.edgeStates ?? [],
    agvPosition: input.position
      ? {
          ...input.position,
          positionInitialized: input.position.positionInitialized ?? true
        }
      : undefined,
    driving: input.driving ?? false,
    paused: input.paused,
    actionStates: input.actionStates ?? [],
    batteryState: {
      batteryCharge: 100,
      charging: false
    },
    operatingMode: "AUTOMATIC",
    errors: input.errors ?? [],
    safetyState: {
      eStop: "NONE",
      fieldViolation: false
    }
  };
}
