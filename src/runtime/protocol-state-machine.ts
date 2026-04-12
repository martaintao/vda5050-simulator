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

  handleOrder(order: OrderInput): void {
    const isUpdateOfCurrentOrder =
      this.state.orderId !== "" && order.orderId === this.state.orderId;

    if (
      isUpdateOfCurrentOrder &&
      order.orderUpdateId <= this.state.orderUpdateId
    ) {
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
      return;
    }

    this.state.orderId = order.orderId;
    this.state.orderUpdateId = order.orderUpdateId;
    this.state.nodeStates = [...order.nodes];
    this.state.edgeStates = [...order.edges];
    this.state.errors = [];
  }

  handleInstantAction(
    actionType: InstantActionType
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

    return "none";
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
