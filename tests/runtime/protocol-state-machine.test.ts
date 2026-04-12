import { describe, expect, it } from "vitest";
import { createInitialRuntimeState } from "../../src/runtime/runtime-state.js";
import { ProtocolStateMachine } from "../../src/runtime/protocol-state-machine.js";

describe("ProtocolStateMachine", () => {
  it("accepts a valid order and exposes order context", () => {
    const runtime = createInitialRuntimeState("Demo", "AGV-001", "2.1.0", {
      x: 0,
      y: 0,
      theta: 0,
      mapId: "virtual-map"
    });
    const machine = new ProtocolStateMachine(runtime);

    machine.handleOrder({
      orderId: "order-001",
      orderUpdateId: 1,
      nodes: [{ nodeId: "n1", sequenceId: 0, released: true }],
      edges: []
    });

    expect(runtime.orderId).toBe("order-001");
    expect(runtime.orderUpdateId).toBe(1);
  });

  it("accepts a newer update for the current order", () => {
    const runtime = createInitialRuntimeState("Demo", "AGV-001", "2.1.0", {
      x: 0,
      y: 0,
      theta: 0,
      mapId: "virtual-map"
    });
    const machine = new ProtocolStateMachine(runtime);

    machine.handleOrder({
      orderId: "order-001",
      orderUpdateId: 1,
      nodes: [{ nodeId: "n1", sequenceId: 0, released: true }],
      edges: []
    });

    machine.handleOrder({
      orderId: "order-001",
      orderUpdateId: 2,
      nodes: [
        { nodeId: "n1", sequenceId: 0, released: true },
        { nodeId: "n2", sequenceId: 2, released: true }
      ],
      edges: [{ edgeId: "e1", sequenceId: 1, released: true }]
    });

    expect(runtime.orderId).toBe("order-001");
    expect(runtime.orderUpdateId).toBe(2);
    expect(runtime.edgeStates).toEqual([
      { edgeId: "e1", sequenceId: 1, released: true }
    ]);
    expect(runtime.errors).toEqual([]);
  });

  it("rejects a deprecated update for the current order", () => {
    const runtime = createInitialRuntimeState("Demo", "AGV-001", "2.1.0", {
      x: 0,
      y: 0,
      theta: 0,
      mapId: "virtual-map"
    });
    const machine = new ProtocolStateMachine(runtime);

    machine.handleOrder({
      orderId: "order-001",
      orderUpdateId: 2,
      nodes: [{ nodeId: "n1", sequenceId: 0, released: true }],
      edges: []
    });

    machine.handleOrder({
      orderId: "order-001",
      orderUpdateId: 1,
      nodes: [
        { nodeId: "n1", sequenceId: 0, released: true },
        { nodeId: "n2", sequenceId: 2, released: true }
      ],
      edges: [{ edgeId: "e1", sequenceId: 1, released: true }]
    });

    expect(runtime.orderUpdateId).toBe(2);
    expect(runtime.edgeStates).toEqual([]);
    expect(runtime.errors).toEqual([
      {
        errorType: "orderValidation",
        errorDescription: "Deprecated order update received",
        errorLevel: "WARNING",
        errorReferences: [
          { referenceKey: "orderId", referenceValue: "order-001" },
          { referenceKey: "orderUpdateId", referenceValue: "1" }
        ]
      }
    ]);
  });
});
