import { buildFactsheet } from "../protocol/builders/factsheet-builder.js";
import type { AgvDetail, AgvSummary } from "../server/types.js";
import { buildInitialStateMessage } from "../protocol/builders/state-builder.js";
import { HeaderSequence } from "../protocol/header.js";
import type { MqttEnvelope } from "../mqtt/mqtt-types.js";
import { createSchemaRegistry } from "../protocol/schema-registry.js";
import { buildTopic } from "../protocol/topic.js";
import type { AgvConfig } from "../config/types.js";
import { resolveActionDuration } from "./action-registry.js";
import { BehaviorEngine } from "./behavior-engine.js";
import { ProtocolStateMachine } from "./protocol-state-machine.js";
import { createInitialRuntimeState } from "./runtime-state.js";

type RuntimeResponse =
  | { kind: "state"; payload: object }
  | { kind: "factsheet"; payload: object }
  | { kind: "none" };

interface OrderNodeInput {
  nodeId: string;
  sequenceId: number;
  released: boolean;
  actions?: Array<{
    actionId: string;
    actionType: string;
    blockingType: string;
    actionParameters?: Array<{ key: string; value: unknown }>;
  }>;
  nodePosition?: {
    x: number;
    y: number;
    theta?: number;
    mapId: string;
  };
}

interface OrderEdgeInput {
  edgeId: string;
  sequenceId: number;
  released: boolean;
  length?: number;
  actions?: Array<{
    actionId: string;
    actionType: string;
    blockingType: string;
    actionParameters?: Array<{ key: string; value: unknown }>;
  }>;
}

interface ActiveTraversal {
  totalDuration: number;
  elapsed: number;
  endNodeId: string;
  endNodeSequenceId: number;
  start: {
    x: number;
    y: number;
    theta: number;
    mapId: string;
  };
  end: {
    x: number;
    y: number;
    theta: number;
    mapId: string;
  };
}

interface ActiveAction {
  actionId: string;
  actionType: string;
  totalDuration: number;
  elapsed: number;
}

interface PendingAction {
  actionId: string;
  actionType: string;
  actionParameters?: Array<{ key: string; value: unknown }>;
}

interface PendingRoute {
  nodes: OrderNodeInput[];
  edges: OrderEdgeInput[];
  segmentIndex: number;
}

const SUPPORTED_ACTION_TYPES = new Set(["lift", "lower", "pick", "drop", "wait"]);

export class AgvRuntime {
  readonly state;
  readonly protocol;
  readonly behavior;
  private readonly headers = new HeaderSequence();
  private readonly schemas = createSchemaRegistry();
  private activeTraversal?: ActiveTraversal;
  private activeAction?: ActiveAction;
  private pendingActions: PendingAction[] = [];
  private pendingRoute?: PendingRoute;
  private pendingRouteFromUpdate = false;
  private activeEdge?: OrderEdgeInput;

  constructor(readonly config: AgvConfig) {
    this.state = createInitialRuntimeState(
      config.manufacturer,
      config.serialNumber,
      config.version,
      config.initialPosition
    );
    this.protocol = new ProtocolStateMachine(this.state);
    this.behavior = new BehaviorEngine({
      linearSpeed: config.linearSpeed,
      angularSpeed: config.angularSpeed
    });
  }

  buildStateMessage() {
    const runtime = this.protocol.getState();
    const message = buildInitialStateMessage({
      headerId: this.headers.next("state"),
      version: this.config.version,
      manufacturer: this.config.manufacturer,
      serialNumber: this.config.serialNumber,
      orderId: runtime.orderId,
      orderUpdateId: runtime.orderUpdateId,
      lastNodeId: runtime.lastNodeId,
      lastNodeSequenceId: runtime.lastNodeSequenceId,
      driving: runtime.driving,
      paused: runtime.paused,
      nodeStates: runtime.nodeStates,
      edgeStates: runtime.edgeStates,
      actionStates: runtime.actionStates,
      errors: runtime.errors,
      position: runtime.position
    });

    const validate = this.schemas.getValidator("state");
    if (!validate(message)) {
      throw new Error("Generated state message does not match schema");
    }

    return message;
  }

  buildFactsheetMessage() {
    const message = buildFactsheet(this.config);
    const validate = this.schemas.getValidator("factsheet");

    if (!validate(message)) {
      throw new Error("Generated factsheet message does not match schema");
    }

    return message;
  }

  getSummary(connected = false): AgvSummary {
    return {
      manufacturer: this.config.manufacturer,
      serialNumber: this.config.serialNumber,
      connected,
      driving: this.state.driving,
      paused: this.state.paused,
      orderId: this.state.orderId,
      orderUpdateId: this.state.orderUpdateId,
      lastNodeId: this.state.lastNodeId,
      position: this.state.position,
      errorCount: this.state.errors.length
    };
  }

  getDetail(connected = false): AgvDetail {
    return {
      ...this.getSummary(connected),
      nodeStates: [...this.state.nodeStates],
      edgeStates: [...this.state.edgeStates],
      actionStates: [...this.state.actionStates],
      errors: [...this.state.errors]
    };
  }

  handleOrder(order: {
    orderId: string;
    orderUpdateId: number;
    nodes: OrderNodeInput[];
    edges: OrderEdgeInput[];
  }) {
    const unsupportedAction = this.findUnsupportedOrderAction(
      order.nodes,
      order.edges
    );
    if (unsupportedAction) {
      this.state.errors = [
        {
          errorType: "unsupportedOrderAction",
          errorDescription: "Unsupported order action received",
          errorLevel: "WARNING",
          errorReferences: [
            {
              referenceKey: "actionId",
              referenceValue: unsupportedAction.actionId
            },
            {
              referenceKey: "actionType",
              referenceValue: unsupportedAction.actionType
            }
          ]
        }
      ];
      return this.buildStateMessage();
    }

    const isUpdateOfCurrentOrder =
      this.state.orderId !== "" && order.orderId === this.state.orderId;
    const previousUpdateId = this.state.orderUpdateId;
    const result = this.protocol.handleOrder(order);

    if (result !== "accepted") {
      return this.buildStateMessage();
    }

    if (
      isUpdateOfCurrentOrder &&
      order.orderUpdateId > previousUpdateId &&
      (this.activeTraversal || this.activeAction || this.pendingRoute)
    ) {
      this.applyOrderUpdate(order.nodes, order.edges);
    } else {
      this.initializeTraversal(order.nodes, order.edges);
    }

    return this.buildStateMessage();
  }

  handleInstantAction(
    actionType:
      | "startPause"
      | "stopPause"
      | "factsheetRequest"
      | "stateRequest"
      | "cancelOrder"
      | string,
    actionId?: string
  ): RuntimeResponse {
    const result = this.protocol.handleInstantAction(actionType, actionId);

    if (result === "factsheet") {
      return {
        kind: "factsheet",
        payload: this.buildFactsheetMessage()
      };
    }

    if (result === "state") {
      return {
        kind: "state",
        payload: this.buildStateMessage()
      };
    }

    return { kind: "none" };
  }

  handleMqttMessage(topic: string, payload: string): MqttEnvelope[] {
    const message = JSON.parse(payload) as Record<string, unknown>;

    if (topic.endsWith("/instantActions")) {
      const actions = Array.isArray(message.actions)
        ? (message.actions as Array<Record<string, unknown>>)
        : [];

      return actions.flatMap((action) => {
        const actionType =
          typeof action.actionType === "string" ? action.actionType : "";
        const actionId =
          typeof action.actionId === "string" ? action.actionId : undefined;
        const response = this.handleInstantAction(
          actionType as
            | "startPause"
            | "stopPause"
            | "factsheetRequest"
            | "stateRequest"
            | "cancelOrder",
          actionId
        );

        if (response.kind === "factsheet") {
          return [
            {
              topic: buildTopic(
                this.config.manufacturer,
                this.config.serialNumber,
                "factsheet"
              ),
              payload: JSON.stringify(response.payload),
              qos: 0
            }
          ];
        }

        if (response.kind === "state") {
          return [
            {
              topic: buildTopic(
                this.config.manufacturer,
                this.config.serialNumber,
                "state"
              ),
              payload: JSON.stringify(response.payload),
              qos: 0
            }
          ];
        }

        return [];
      });
    }

    if (topic.endsWith("/order")) {
      const response = this.handleOrder({
        orderId: String(message.orderId ?? ""),
        orderUpdateId: Number(message.orderUpdateId ?? 0),
        nodes: Array.isArray(message.nodes)
          ? (message.nodes as OrderNodeInput[])
          : [],
        edges: Array.isArray(message.edges)
          ? (message.edges as OrderEdgeInput[])
          : []
      });

      return [
        {
          topic: buildTopic(this.config.manufacturer, this.config.serialNumber, "state"),
          payload: JSON.stringify(response),
          qos: 0
        }
      ];
    }

    return [];
  }

  tick(deltaSeconds: number): void {
    if (!this.activeTraversal || this.state.paused) {
      if (this.activeAction) {
        this.advanceAction(deltaSeconds);
      }
      return;
    }

    this.activeTraversal.elapsed = Math.min(
      this.activeTraversal.totalDuration,
      this.activeTraversal.elapsed + deltaSeconds
    );

    const progress =
      this.activeTraversal.totalDuration === 0
        ? 1
        : this.activeTraversal.elapsed / this.activeTraversal.totalDuration;
    const nextPosition = this.behavior.interpolatePosition(
      this.activeTraversal.start,
      this.activeTraversal.end,
      progress
    );

    this.state.position = {
      x: nextPosition.x,
      y: nextPosition.y,
      theta: this.activeTraversal.end.theta,
      mapId: this.activeTraversal.end.mapId
    };

    if (progress >= 1) {
      this.state.driving = false;
      this.state.lastNodeId =
        this.activeTraversal.endNodeId ?? this.state.lastNodeId;
      this.state.lastNodeSequenceId =
        this.activeTraversal.endNodeSequenceId ?? this.state.lastNodeSequenceId;
      this.activeTraversal = undefined;

      if (this.activeEdge?.actions?.length) {
        this.pendingActions = this.activeEdge.actions.map((action) => ({
          actionId: action.actionId,
          actionType: action.actionType,
          actionParameters: action.actionParameters
        }));
        this.state.actionStates.push(
          ...this.activeEdge.actions.map((action) => ({
            actionId: action.actionId,
            actionType: action.actionType,
            actionStatus: "WAITING"
          }))
        );
        this.activeAction = this.createActiveAction(this.pendingActions.shift()!);
        return;
      }

      this.finishTraversal();
    }
  }

  private initializeTraversal(
    nodes: OrderNodeInput[],
    edges: OrderEdgeInput[]
  ): void {
    this.pendingRouteFromUpdate = false;
    this.pendingRoute = { nodes, edges, segmentIndex: 0 };
    const startNode = nodes[0];

    if (startNode?.nodePosition) {
      this.state.position = {
        x: startNode.nodePosition.x,
        y: startNode.nodePosition.y,
        theta: startNode.nodePosition.theta ?? this.state.position.theta,
        mapId: startNode.nodePosition.mapId
      };
      this.state.lastNodeId = startNode.nodeId;
      this.state.lastNodeSequenceId = startNode.sequenceId;
    }

    if (!startNode?.nodePosition || nodes.length < 2 || edges.length < 1) {
      this.state.driving = false;
      this.activeTraversal = undefined;
      return;
    }

    const firstAction = startNode.actions?.[0];
    if (startNode.actions?.length) {
      this.pendingActions = startNode.actions.map((action) => ({
        actionId: action.actionId,
        actionType: action.actionType,
        actionParameters: action.actionParameters
      }));
      this.state.actionStates = startNode.actions.map((action) => ({
        actionId: action.actionId,
        actionType: action.actionType,
        actionStatus: "WAITING"
      }));
      this.activeAction = this.createActiveAction(this.pendingActions.shift()!);
      this.state.driving = false;
      this.activeTraversal = undefined;
      return;
    }

    this.startTraversalAt(0);
  }

  private applyOrderUpdate(
    nodes: OrderNodeInput[],
    edges: OrderEdgeInput[]
  ): void {
    this.pendingRouteFromUpdate = true;
    this.pendingRoute = { nodes, edges, segmentIndex: 0 };
    this.state.nodeStates = [...nodes];
    this.state.edgeStates = edges.length
      ? [
          {
            edgeId: edges[0].edgeId,
            sequenceId: edges[0].sequenceId,
            released: edges[0].released
          }
        ]
      : [];
    this.activeEdge = edges[0];
  }

  private advanceAction(deltaSeconds: number): void {
    if (!this.activeAction) {
      return;
    }

    const actionState = this.state.actionStates.find(
      (entry) => entry.actionId === this.activeAction?.actionId
    );

    if (actionState && actionState.actionStatus === "WAITING") {
      actionState.actionStatus = "RUNNING";
    }

    this.activeAction.elapsed = Math.min(
      this.activeAction.totalDuration,
      this.activeAction.elapsed + deltaSeconds
    );

    if (this.activeAction.elapsed >= this.activeAction.totalDuration) {
      if (actionState) {
        actionState.actionStatus = "FINISHED";
      }

      if (this.pendingActions.length > 0) {
        this.activeAction = this.createActiveAction(this.pendingActions.shift()!);
        return;
      }

      this.activeAction = undefined;

      if (this.activeEdge?.actions?.length) {
        this.finishTraversal();
        return;
      }

      if (this.pendingRoute) {
        this.startTraversalAt(this.getActiveSegmentIndex());
      }
    }
  }

  private createActiveAction(action: PendingAction): ActiveAction {
    return {
      actionId: action.actionId,
      actionType: action.actionType,
      totalDuration: resolveActionDuration(
        action.actionType,
        this.config.actionDurations,
        action.actionParameters
      ),
      elapsed: 0
    };
  }

  private finishTraversal(): void {
    if (this.pendingRouteFromUpdate && this.pendingRoute) {
      this.pendingRouteFromUpdate = false;
      this.startTraversalAt(0);
      return;
    }

    const nextSegmentIndex = this.getActiveSegmentIndex() + 1;

    if (
      this.pendingRoute &&
      nextSegmentIndex < this.pendingRoute.edges.length
    ) {
      this.pendingRoute.segmentIndex = nextSegmentIndex;
      this.startTraversalAt(nextSegmentIndex);
      return;
    }

    this.state.nodeStates = [];
    this.state.edgeStates = [];
    this.activeEdge = undefined;
    this.pendingRoute = undefined;
  }

  private startTraversalAt(segmentIndex: number): void {
    if (!this.pendingRoute) {
      return;
    }

    const startNode = this.pendingRoute.nodes[segmentIndex];
    const endNode = this.pendingRoute.nodes[segmentIndex + 1];
    const edge = this.pendingRoute.edges[segmentIndex];

    if (!startNode?.nodePosition || !endNode?.nodePosition || !edge) {
      return;
    }

    const start = {
      x: startNode.nodePosition.x,
      y: startNode.nodePosition.y,
      theta: startNode.nodePosition.theta ?? 0,
      mapId: startNode.nodePosition.mapId
    };
    const end = {
      x: endNode.nodePosition.x,
      y: endNode.nodePosition.y,
      theta: endNode.nodePosition.theta ?? start.theta,
      mapId: endNode.nodePosition.mapId
    };
    const length =
      edge.length ??
      Math.hypot(end.x - start.x, end.y - start.y);

    this.activeTraversal = {
      totalDuration: this.behavior.calculateTravelDuration(length),
      elapsed: 0,
      endNodeId: endNode.nodeId,
      endNodeSequenceId: endNode.sequenceId,
      start,
      end
    };
    this.activeEdge = edge;
    this.state.edgeStates = [
      {
        edgeId: edge.edgeId,
        sequenceId: edge.sequenceId,
        released: edge.released
      }
    ];
    this.state.driving = true;
  }

  private getActiveSegmentIndex(): number {
    return this.pendingRoute?.segmentIndex ?? 0;
  }

  private findUnsupportedOrderAction(
    nodes: OrderNodeInput[],
    edges: OrderEdgeInput[]
  ): { actionId: string; actionType: string } | undefined {
    for (const node of nodes) {
      for (const action of node.actions ?? []) {
        if (!SUPPORTED_ACTION_TYPES.has(action.actionType)) {
          return {
            actionId: action.actionId,
            actionType: action.actionType
          };
        }
      }
    }

    for (const edge of edges) {
      for (const action of edge.actions ?? []) {
        if (!SUPPORTED_ACTION_TYPES.has(action.actionType)) {
          return {
            actionId: action.actionId,
            actionType: action.actionType
          };
        }
      }
    }

    return undefined;
  }
}
