import { describe, expect, it } from "vitest";
import { loadSimulatorConfig } from "../../src/cli/load-config.js";
import { buildTopic } from "../../src/protocol/topic.js";
import { AgvRuntime } from "../../src/runtime/agv-runtime.js";
import { SimulatorManager } from "../../src/runtime/simulator-manager.js";

describe("loadSimulatorConfig", () => {
  it("loads multiple agv definitions", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");

    expect(config.agvs).toHaveLength(2);
    expect(config.agvs[0]?.serialNumber).toBe("AGV-001");
  });

  it("creates simulator runtimes from loaded config", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const manager = new SimulatorManager(config.agvs);

    expect(manager.listRuntimes()).toHaveLength(2);
    expect(manager.getRuntime("AGV-001")?.config.serialNumber).toBe("AGV-001");
  });

  it("returns a valid state payload for stateRequest", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime(config.agvs[0]!);

    const result = runtime.handleInstantAction("stateRequest");

    expect(result.kind).toBe("state");
  });

  it("returns a valid factsheet payload for factsheetRequest", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime(config.agvs[0]!);

    const result = runtime.handleInstantAction("factsheetRequest");

    expect(result.kind).toBe("factsheet");
  });

  it("handles instantActions MQTT message and emits factsheet topic", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime(config.agvs[0]!);

    const outgoing = runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "instantActions"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        actions: [
          {
            actionId: "factsheet-1",
            actionType: "factsheetRequest",
            blockingType: "NONE"
          }
        ]
      })
    );

    expect(outgoing).toHaveLength(1);
    expect(outgoing[0]?.topic).toBe(buildTopic("Demo", "AGV-001", "factsheet"));
  });

  it("handles order MQTT message and emits state topic", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime(config.agvs[0]!);

    const outgoing = runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-1",
        orderUpdateId: 1,
        nodes: [
          {
            nodeId: "n1",
            sequenceId: 0,
            released: true,
            nodePosition: {
              x: 0,
              y: 0,
              mapId: "virtual-map"
            }
          }
        ],
        edges: []
      })
    );

    expect(outgoing).toHaveLength(1);
    expect(outgoing[0]?.topic).toBe(buildTopic("Demo", "AGV-001", "state"));
  });

  it("handles startPause and stopPause via MQTT and updates paused state", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime(config.agvs[0]!);

    const paused = runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "instantActions"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        actions: [
          {
            actionId: "pause-1",
            actionType: "startPause",
            blockingType: "NONE"
          }
        ]
      })
    );

    expect(paused).toHaveLength(1);
    expect(JSON.parse(paused[0]!.payload).paused).toBe(true);

    const resumed = runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "instantActions"),
      JSON.stringify({
        headerId: 2,
        timestamp: "2026-04-12T00:00:01.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        actions: [
          {
            actionId: "pause-2",
            actionType: "stopPause",
            blockingType: "NONE"
          }
        ]
      })
    );

    expect(resumed).toHaveLength(1);
    expect(JSON.parse(resumed[0]!.payload).paused).toBe(false);
  });

  it("handles cancelOrder via MQTT and clears pending nodes and edges", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime(config.agvs[0]!);

    runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-1",
        orderUpdateId: 1,
        nodes: [
          {
            nodeId: "n1",
            sequenceId: 0,
            released: true,
            nodePosition: {
              x: 0,
              y: 0,
              mapId: "virtual-map"
            }
          }
        ],
        edges: [
          {
            edgeId: "e1",
            sequenceId: 1,
            released: true,
            startNodeId: "n1",
            endNodeId: "n2",
            actions: []
          }
        ]
      })
    );

    const canceled = runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "instantActions"),
      JSON.stringify({
        headerId: 2,
        timestamp: "2026-04-12T00:00:01.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        actions: [
          {
            actionId: "cancel-1",
            actionType: "cancelOrder",
            blockingType: "NONE"
          }
        ]
      })
    );

    expect(canceled).toHaveLength(1);
    const payload = JSON.parse(canceled[0]!.payload);
    expect(payload.topic).toBeUndefined();
    expect(payload.orderId).toBe("order-1");
    expect(payload.nodeStates).toEqual([]);
    expect(payload.edgeStates).toEqual([]);
  });

  it("reports unsupported instant actions as state errors", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime(config.agvs[0]!);

    const outgoing = runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "instantActions"),
      JSON.stringify({
        headerId: 99,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        actions: [
          {
            actionId: "unsupported-1",
            actionType: "beepNow",
            blockingType: "NONE"
          }
        ]
      })
    );

    expect(outgoing).toHaveLength(1);
    const payload = JSON.parse(outgoing[0]!.payload);
    expect(payload.errors).toEqual([
      {
        errorType: "unsupportedInstantAction",
        errorDescription: "Unsupported instant action received",
        errorLevel: "WARNING",
        errorReferences: [
          { referenceKey: "actionId", referenceValue: "unsupported-1" },
          { referenceKey: "actionType", referenceValue: "beepNow" }
        ]
      }
    ]);
  });

  it("rejects orders that contain unsupported actions", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime(config.agvs[0]!);

    const outgoing = runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 100,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-bad-action-1",
        orderUpdateId: 1,
        nodes: [
          {
            nodeId: "n1",
            sequenceId: 0,
            released: true,
            nodePosition: {
              x: 0,
              y: 0,
              theta: 0,
              mapId: "virtual-map"
            },
            actions: [
              {
                actionId: "unsupported-order-action-1",
                actionType: "flashBeacon",
                blockingType: "HARD",
                actionParameters: []
              }
            ]
          },
          {
            nodeId: "n2",
            sequenceId: 2,
            released: true,
            nodePosition: {
              x: 5,
              y: 0,
              theta: 0,
              mapId: "virtual-map"
            }
          }
        ],
        edges: [
          {
            edgeId: "e1",
            sequenceId: 1,
            released: true,
            startNodeId: "n1",
            endNodeId: "n2",
            length: 5,
            actions: []
          }
        ]
      })
    );

    expect(outgoing).toHaveLength(1);
    const payload = JSON.parse(outgoing[0]!.payload);
    expect(payload.orderId).toBe("");
    expect(payload.driving).toBe(false);
    expect(payload.errors).toEqual([
      {
        errorType: "unsupportedOrderAction",
        errorDescription: "Unsupported order action received",
        errorLevel: "WARNING",
        errorReferences: [
          {
            referenceKey: "actionId",
            referenceValue: "unsupported-order-action-1"
          },
          {
            referenceKey: "actionType",
            referenceValue: "flashBeacon"
          }
        ]
      }
    ]);
  });

  it("advances order execution over time and updates position", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime({
      ...config.agvs[0]!,
      linearSpeed: 1
    });

    runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-drive-1",
        orderUpdateId: 1,
        nodes: [
          {
            nodeId: "n1",
            sequenceId: 0,
            released: true,
            nodePosition: {
              x: 0,
              y: 0,
              theta: 0,
              mapId: "virtual-map"
            }
          },
          {
            nodeId: "n2",
            sequenceId: 2,
            released: true,
            nodePosition: {
              x: 10,
              y: 0,
              theta: 0,
              mapId: "virtual-map"
            }
          }
        ],
        edges: [
          {
            edgeId: "e1",
            sequenceId: 1,
            released: true,
            startNodeId: "n1",
            endNodeId: "n2",
            length: 10,
            actions: []
          }
        ]
      })
    );

    let state = runtime.buildStateMessage();
    expect(state.driving).toBe(true);
    expect(state.agvPosition.x).toBe(0);
    expect(state.lastNodeId).toBe("n1");
    expect(state.lastNodeSequenceId).toBe(0);
    expect(state.edgeStates).toEqual([
      {
        edgeId: "e1",
        sequenceId: 1,
        released: true
      }
    ]);

    runtime.tick(5);
    state = runtime.buildStateMessage();
    expect(state.driving).toBe(true);
    expect(state.agvPosition.x).toBeCloseTo(5);
    expect(state.lastNodeId).toBe("n1");

    runtime.tick(5);
    state = runtime.buildStateMessage();
    expect(state.driving).toBe(false);
    expect(state.agvPosition.x).toBeCloseTo(10);
    expect(state.lastNodeId).toBe("n2");
    expect(state.lastNodeSequenceId).toBe(2);
    expect(state.edgeStates).toEqual([]);
  });

  it("executes wait action before driving and updates actionStates", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime({
      ...config.agvs[0]!,
      linearSpeed: 1,
      actionDurations: {
        ...config.agvs[0]!.actionDurations,
        wait: 2
      }
    });

    runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-action-1",
        orderUpdateId: 1,
        nodes: [
          {
            nodeId: "n1",
            sequenceId: 0,
            released: true,
            nodePosition: {
              x: 0,
              y: 0,
              theta: 0,
              mapId: "virtual-map"
            },
            actions: [
              {
                actionId: "wait-1",
                actionType: "wait",
                blockingType: "HARD",
                actionParameters: [
                  {
                    key: "duration",
                    value: 2
                  }
                ]
              }
            ]
          },
          {
            nodeId: "n2",
            sequenceId: 2,
            released: true,
            nodePosition: {
              x: 10,
              y: 0,
              theta: 0,
              mapId: "virtual-map"
            }
          }
        ],
        edges: [
          {
            edgeId: "e1",
            sequenceId: 1,
            released: true,
            startNodeId: "n1",
            endNodeId: "n2",
            length: 10,
            actions: []
          }
        ]
      })
    );

    let state = runtime.buildStateMessage();
    expect(state.driving).toBe(false);
    expect(state.actionStates).toEqual([
      {
        actionId: "wait-1",
        actionType: "wait",
        actionStatus: "WAITING"
      }
    ]);

    runtime.tick(1);
    state = runtime.buildStateMessage();
    expect(state.driving).toBe(false);
    expect(state.actionStates[0]?.actionStatus).toBe("RUNNING");

    runtime.tick(1);
    state = runtime.buildStateMessage();
    expect(state.actionStates[0]?.actionStatus).toBe("FINISHED");
    expect(state.driving).toBe(true);
  });

  it("executes multiple node actions sequentially before driving", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime({
      ...config.agvs[0]!,
      linearSpeed: 1,
      actionDurations: {
        ...config.agvs[0]!.actionDurations,
        wait: 1
      }
    });

    runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-action-2",
        orderUpdateId: 1,
        nodes: [
          {
            nodeId: "n1",
            sequenceId: 0,
            released: true,
            nodePosition: {
              x: 0,
              y: 0,
              theta: 0,
              mapId: "virtual-map"
            },
            actions: [
              {
                actionId: "wait-1",
                actionType: "wait",
                blockingType: "HARD",
                actionParameters: [{ key: "duration", value: 1 }]
              },
              {
                actionId: "wait-2",
                actionType: "wait",
                blockingType: "HARD",
                actionParameters: [{ key: "duration", value: 1 }]
              }
            ]
          },
          {
            nodeId: "n2",
            sequenceId: 2,
            released: true,
            nodePosition: {
              x: 10,
              y: 0,
              theta: 0,
              mapId: "virtual-map"
            }
          }
        ],
        edges: [
          {
            edgeId: "e1",
            sequenceId: 1,
            released: true,
            startNodeId: "n1",
            endNodeId: "n2",
            length: 10,
            actions: []
          }
        ]
      })
    );

    let state = runtime.buildStateMessage();
    expect(state.driving).toBe(false);
    expect(state.actionStates.map((item) => item.actionStatus)).toEqual([
      "WAITING",
      "WAITING"
    ]);

    runtime.tick(1);
    state = runtime.buildStateMessage();
    expect(state.driving).toBe(false);
    expect(state.actionStates.map((item) => item.actionStatus)).toEqual([
      "FINISHED",
      "WAITING"
    ]);

    runtime.tick(1);
    state = runtime.buildStateMessage();
    expect(state.actionStates.map((item) => item.actionStatus)).toEqual([
      "FINISHED",
      "FINISHED"
    ]);
    expect(state.driving).toBe(true);
  });

  it("executes edge actions after driving before clearing edge state", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime({
      ...config.agvs[0]!,
      linearSpeed: 1,
      actionDurations: {
        ...config.agvs[0]!.actionDurations,
        wait: 1
      }
    });

    runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-edge-action-1",
        orderUpdateId: 1,
        nodes: [
          {
            nodeId: "n1",
            sequenceId: 0,
            released: true,
            nodePosition: {
              x: 0,
              y: 0,
              theta: 0,
              mapId: "virtual-map"
            }
          },
          {
            nodeId: "n2",
            sequenceId: 2,
            released: true,
            nodePosition: {
              x: 5,
              y: 0,
              theta: 0,
              mapId: "virtual-map"
            }
          }
        ],
        edges: [
          {
            edgeId: "e1",
            sequenceId: 1,
            released: true,
            startNodeId: "n1",
            endNodeId: "n2",
            length: 5,
            actions: [
              {
                actionId: "edge-wait-1",
                actionType: "wait",
                blockingType: "HARD",
                actionParameters: [{ key: "duration", value: 1 }]
              }
            ]
          }
        ]
      })
    );

    runtime.tick(5);
    let state = runtime.buildStateMessage();
    expect(state.driving).toBe(false);
    expect(state.lastNodeId).toBe("n2");
    expect(state.edgeStates).toEqual([
      {
        edgeId: "e1",
        sequenceId: 1,
        released: true
      }
    ]);
    expect(state.actionStates.at(-1)).toEqual({
      actionId: "edge-wait-1",
      actionType: "wait",
      actionStatus: "WAITING"
    });

    runtime.tick(1);
    state = runtime.buildStateMessage();
    expect(state.actionStates.at(-1)?.actionStatus).toBe("FINISHED");
    expect(state.edgeStates).toEqual([]);
  });

  it("continues across multiple edges within one order", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime({
      ...config.agvs[0]!,
      linearSpeed: 1
    });

    runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-multi-edge-1",
        orderUpdateId: 1,
        nodes: [
          {
            nodeId: "n1",
            sequenceId: 0,
            released: true,
            nodePosition: { x: 0, y: 0, theta: 0, mapId: "virtual-map" }
          },
          {
            nodeId: "n2",
            sequenceId: 2,
            released: true,
            nodePosition: { x: 5, y: 0, theta: 0, mapId: "virtual-map" }
          },
          {
            nodeId: "n3",
            sequenceId: 4,
            released: true,
            nodePosition: { x: 10, y: 0, theta: 0, mapId: "virtual-map" }
          }
        ],
        edges: [
          {
            edgeId: "e1",
            sequenceId: 1,
            released: true,
            startNodeId: "n1",
            endNodeId: "n2",
            length: 5,
            actions: []
          },
          {
            edgeId: "e2",
            sequenceId: 3,
            released: true,
            startNodeId: "n2",
            endNodeId: "n3",
            length: 5,
            actions: []
          }
        ]
      })
    );

    runtime.tick(5);
    let state = runtime.buildStateMessage();
    expect(state.driving).toBe(true);
    expect(state.lastNodeId).toBe("n2");
    expect(state.agvPosition.x).toBeCloseTo(5);
    expect(state.edgeStates).toEqual([
      {
        edgeId: "e2",
        sequenceId: 3,
        released: true
      }
    ]);

    runtime.tick(5);
    state = runtime.buildStateMessage();
    expect(state.driving).toBe(false);
    expect(state.lastNodeId).toBe("n3");
    expect(state.agvPosition.x).toBeCloseTo(10);
    expect(state.edgeStates).toEqual([]);
  });

  it("applies a valid order update to the remaining route while driving", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime({
      ...config.agvs[0]!,
      linearSpeed: 1
    });

    runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-update-runtime-1",
        orderUpdateId: 1,
        nodes: [
          {
            nodeId: "n1",
            sequenceId: 0,
            released: true,
            nodePosition: { x: 0, y: 0, theta: 0, mapId: "virtual-map" }
          },
          {
            nodeId: "n2",
            sequenceId: 2,
            released: true,
            nodePosition: { x: 5, y: 0, theta: 0, mapId: "virtual-map" }
          }
        ],
        edges: [
          {
            edgeId: "e1",
            sequenceId: 1,
            released: true,
            startNodeId: "n1",
            endNodeId: "n2",
            length: 5,
            actions: []
          }
        ]
      })
    );

    runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 2,
        timestamp: "2026-04-12T00:00:01.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-update-runtime-1",
        orderUpdateId: 2,
        nodes: [
          {
            nodeId: "n2",
            sequenceId: 2,
            released: true,
            nodePosition: { x: 5, y: 0, theta: 0, mapId: "virtual-map" }
          },
          {
            nodeId: "n3",
            sequenceId: 4,
            released: true,
            nodePosition: { x: 10, y: 0, theta: 0, mapId: "virtual-map" }
          }
        ],
        edges: [
          {
            edgeId: "e2",
            sequenceId: 3,
            released: true,
            startNodeId: "n2",
            endNodeId: "n3",
            length: 5,
            actions: []
          }
        ]
      })
    );

    runtime.tick(5);
    let state = runtime.buildStateMessage();
    expect(state.orderUpdateId).toBe(2);
    expect(state.driving).toBe(true);
    expect(state.lastNodeId).toBe("n2");
    expect(state.edgeStates).toEqual([
      {
        edgeId: "e2",
        sequenceId: 3,
        released: true
      }
    ]);

    runtime.tick(5);
    state = runtime.buildStateMessage();
    expect(state.driving).toBe(false);
    expect(state.lastNodeId).toBe("n3");
    expect(state.agvPosition.x).toBeCloseTo(10);
  });

  it("keeps current route when a deprecated order update is rejected", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");
    const runtime = new AgvRuntime({
      ...config.agvs[0]!,
      linearSpeed: 1
    });

    runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-update-runtime-2",
        orderUpdateId: 2,
        nodes: [
          {
            nodeId: "n1",
            sequenceId: 0,
            released: true,
            nodePosition: { x: 0, y: 0, theta: 0, mapId: "virtual-map" }
          },
          {
            nodeId: "n2",
            sequenceId: 2,
            released: true,
            nodePosition: { x: 5, y: 0, theta: 0, mapId: "virtual-map" }
          }
        ],
        edges: [
          {
            edgeId: "e1",
            sequenceId: 1,
            released: true,
            startNodeId: "n1",
            endNodeId: "n2",
            length: 5,
            actions: []
          }
        ]
      })
    );

    runtime.handleMqttMessage(
      buildTopic("Demo", "AGV-001", "order"),
      JSON.stringify({
        headerId: 2,
        timestamp: "2026-04-12T00:00:01.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        orderId: "order-update-runtime-2",
        orderUpdateId: 1,
        nodes: [
          {
            nodeId: "wrong-node",
            sequenceId: 99,
            released: true,
            nodePosition: { x: 99, y: 0, theta: 0, mapId: "virtual-map" }
          },
          {
            nodeId: "n3",
            sequenceId: 4,
            released: true,
            nodePosition: { x: 10, y: 0, theta: 0, mapId: "virtual-map" }
          }
        ],
        edges: [
          {
            edgeId: "wrong-edge",
            sequenceId: 3,
            released: true,
            startNodeId: "wrong-node",
            endNodeId: "n3",
            length: 1,
            actions: []
          }
        ]
      })
    );

    runtime.tick(5);
    const state = runtime.buildStateMessage();

    expect(state.orderUpdateId).toBe(2);
    expect(state.lastNodeId).toBe("n2");
    expect(state.agvPosition.x).toBeCloseTo(5);
    expect(state.errors).toEqual([
      {
        errorType: "orderValidation",
        errorDescription: "Deprecated order update received",
        errorLevel: "WARNING",
        errorReferences: [
          { referenceKey: "orderId", referenceValue: "order-update-runtime-2" },
          { referenceKey: "orderUpdateId", referenceValue: "1" }
        ]
      }
    ]);
  });
});
