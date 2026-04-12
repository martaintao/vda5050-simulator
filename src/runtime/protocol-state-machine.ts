import type { RuntimeState } from "./runtime-state.js";

interface OrderInput {
  orderId: string;
  orderUpdateId: number;
  nodes: Array<{ nodeId: string; sequenceId: number; released: boolean }>;
  edges: Array<{ edgeId: string; sequenceId: number; released: boolean }>;
}

type InstantActionType =
  | "startPause"
  | "stopPause"
  | "factsheetRequest"
  | "stateRequest"
  | "cancelOrder";

export class ProtocolStateMachine {
  constructor(private readonly state: RuntimeState) {}

  handleOrder(order: OrderInput): "accepted" | "discarded" | "rejected" {
    const isUpdateOfCurrentOrder =
      this.state.orderId !== "" && order.orderId === this.state.orderId;

    if (!isUpdateOfCurrentOrder) {
      this.state.orderId = order.orderId;
      this.state.orderUpdateId = order.orderUpdateId;
      this.state.nodeStates = [...order.nodes];
      this.state.edgeStates = [...order.edges];
      this.state.errors = [];
      return "accepted";
    }

    if (order.orderUpdateId < this.state.orderUpdateId) {
      this.rejectOrder("Deprecated order update received", [
        {
          referenceKey: "orderId",
          referenceValue: order.orderId
        },
        {
          referenceKey: "orderUpdateId",
          referenceValue: String(order.orderUpdateId)
        }
      ]);
      return "rejected";
    }

    if (order.orderUpdateId === this.state.orderUpdateId) {
      return "discarded";
    }

    const firstNode = order.nodes[0];
    const currentDecisionPoint = this.state.nodeStates.at(-1);
    const isRunningOrder =
      this.state.nodeStates.length > 0 || this.state.edgeStates.length > 0;
    const isValidContinuation =
      isRunningOrder
        ? firstNode?.nodeId === currentDecisionPoint?.nodeId &&
          firstNode?.sequenceId === currentDecisionPoint?.sequenceId
        : firstNode?.nodeId === this.state.lastNodeId &&
          firstNode?.sequenceId === this.state.lastNodeSequenceId;

    if (!isValidContinuation) {
      this.rejectOrder("Invalid order update continuation", [
        {
          referenceKey: "orderId",
          referenceValue: order.orderId
        },
        {
          referenceKey: "orderUpdateId",
          referenceValue: String(order.orderUpdateId)
        }
      ]);
      return "rejected";
    }

    this.state.orderId = order.orderId;
    this.state.orderUpdateId = order.orderUpdateId;
    this.state.nodeStates = [...order.nodes];
    this.state.edgeStates = [...order.edges];
    this.state.errors = [];
    return "accepted";
  }

  handleInstantAction(
    actionType: string,
    actionId?: string
  ): "factsheet" | "state" | "none" {
    if (actionType === "startPause") {
      this.state.paused = true;
      return "state";
    }

    if (actionType === "stopPause") {
      this.state.paused = false;
      return "state";
    }

    if (actionType === "factsheetRequest") {
      return "factsheet";
    }

    if (actionType === "stateRequest") {
      return "state";
    }

    if (actionType === "cancelOrder") {
      this.state.nodeStates = [];
      this.state.edgeStates = [];
      this.state.actionStates = [];
      this.state.driving = false;
      this.state.paused = false;
      return "state";
    }

    this.state.errors.push({
      errorType: "unsupportedInstantAction",
      errorDescription: "Unsupported instant action received",
      errorLevel: "WARNING",
      errorReferences: [
        ...(actionId
          ? [{ referenceKey: "actionId", referenceValue: actionId }]
          : []),
        { referenceKey: "actionType", referenceValue: actionType }
      ]
    });
    return "state";
  }

  rejectOrder(
    errorDescription: string,
    errorReferences?: Array<{
      referenceKey: string;
      referenceValue: string;
    }>
  ): void {
    this.state.errors.push({
      errorType: "orderValidation",
      errorDescription,
      errorLevel: "WARNING",
      errorReferences
    });
  }

  getState(): RuntimeState {
    return this.state;
  }
}
