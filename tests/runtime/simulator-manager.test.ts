import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  MqttAdapter,
  MqttConnectOptions,
  MqttEnvelope
} from "../../src/mqtt/mqtt-types.js";
import { buildTopic } from "../../src/protocol/topic.js";
import { SimulatorManager } from "../../src/runtime/simulator-manager.js";

class FakeMqttAdapter implements MqttAdapter {
  connected = false;
  subscriptions: string[] = [];
  published: MqttEnvelope[] = [];
  onMessage?: (topic: string, payload: string) => void;
  connectOptions?: MqttConnectOptions;

  async connect(options?: MqttConnectOptions): Promise<void> {
    this.connected = true;
    this.connectOptions = options;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  async publish(message: MqttEnvelope): Promise<void> {
    this.published.push(message);
  }

  async subscribe(
    topics: string[],
    onMessage: (topic: string, payload: string) => void
  ): Promise<void> {
    this.subscriptions.push(...topics);
    this.onMessage = onMessage;
  }
}

describe("SimulatorManager", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates isolated runtimes for each agv", () => {
    const manager = new SimulatorManager([
      {
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        version: "2.1.0",
        linearSpeed: 1,
        angularSpeed: 1,
        initialPosition: { x: 0, y: 0, theta: 0, mapId: "m" },
        actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 }
      },
      {
        manufacturer: "Demo",
        serialNumber: "AGV-002",
        version: "2.1.0",
        linearSpeed: 1,
        angularSpeed: 1,
        initialPosition: { x: 1, y: 1, theta: 0, mapId: "m" },
        actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 }
      }
    ]);

    expect(manager.getRuntime("AGV-001")).not.toBe(manager.getRuntime("AGV-002"));
  });

  it("subscribes to order and instantActions topics for each agv", async () => {
    const mqtt = new FakeMqttAdapter();
    const manager = new SimulatorManager(
      [
        {
          manufacturer: "Demo",
          serialNumber: "AGV-001",
          version: "2.1.0",
          linearSpeed: 1,
          angularSpeed: 1,
          initialPosition: { x: 0, y: 0, theta: 0, mapId: "m" },
          actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 }
        }
      ],
      mqtt
    );

    await manager.start();

    expect(mqtt.connected).toBe(true);
    expect(mqtt.subscriptions).toEqual([
      buildTopic("Demo", "AGV-001", "order"),
      buildTopic("Demo", "AGV-001", "instantActions")
    ]);
    expect(mqtt.published[0]?.topic).toBe(buildTopic("Demo", "AGV-001", "connection"));
    expect(JSON.parse(mqtt.published[0]!.payload).connectionState).toBe("ONLINE");
    expect(mqtt.connectOptions?.will?.topic).toBe(
      buildTopic("Demo", "AGV-001", "connection")
    );
    expect(
      JSON.parse(mqtt.connectOptions!.will!.payload).connectionState
    ).toBe("CONNECTIONBROKEN");
  });

  it("publishes runtime responses received from MQTT messages", async () => {
    const mqtt = new FakeMqttAdapter();
    const manager = new SimulatorManager(
      [
        {
          manufacturer: "Demo",
          serialNumber: "AGV-001",
          version: "2.1.0",
          linearSpeed: 1,
          angularSpeed: 1,
          initialPosition: { x: 0, y: 0, theta: 0, mapId: "m" },
          actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 }
        }
      ],
      mqtt
    );

    await manager.start();
    mqtt.published = [];
    await mqtt.onMessage?.(
      buildTopic("Demo", "AGV-001", "instantActions"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-12T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        actions: [
          {
            actionId: "state-1",
            actionType: "stateRequest",
            blockingType: "NONE"
          }
        ]
      })
    );

    expect(mqtt.published).toHaveLength(1);
    expect(mqtt.published[0]?.topic).toBe(buildTopic("Demo", "AGV-001", "state"));
  });

  it("publishes updated state snapshots when ticking active runtimes", async () => {
    const mqtt = new FakeMqttAdapter();
    const manager = new SimulatorManager(
      [
        {
          manufacturer: "Demo",
          serialNumber: "AGV-001",
          version: "2.1.0",
          linearSpeed: 1,
          angularSpeed: 1,
          initialPosition: { x: 0, y: 0, theta: 0, mapId: "virtual-map" },
          actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 }
        }
      ],
      mqtt
    );

    await manager.start();
    await mqtt.onMessage?.(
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
            nodePosition: { x: 0, y: 0, theta: 0, mapId: "virtual-map" }
          },
          {
            nodeId: "n2",
            sequenceId: 2,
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
            length: 10,
            actions: []
          }
        ]
      })
    );

    mqtt.published = [];
    await manager.tick(5);

    expect(mqtt.published).toHaveLength(1);
    expect(mqtt.published[0]?.topic).toBe(buildTopic("Demo", "AGV-001", "state"));
    expect(JSON.parse(mqtt.published[0]!.payload).agvPosition.x).toBeCloseTo(5);
  });

  it("auto ticks and publishes state snapshots on an interval", async () => {
    vi.useFakeTimers();

    const mqtt = new FakeMqttAdapter();
    const manager = new SimulatorManager(
      [
        {
          manufacturer: "Demo",
          serialNumber: "AGV-001",
          version: "2.1.0",
          linearSpeed: 1,
          angularSpeed: 1,
          initialPosition: { x: 0, y: 0, theta: 0, mapId: "virtual-map" },
          actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 }
        }
      ],
      mqtt,
      undefined,
      1000
    );

    await manager.start();
    await mqtt.onMessage?.(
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
            nodePosition: { x: 0, y: 0, theta: 0, mapId: "virtual-map" }
          },
          {
            nodeId: "n2",
            sequenceId: 2,
            released: true,
            nodePosition: { x: 2, y: 0, theta: 0, mapId: "virtual-map" }
          }
        ],
        edges: [
          {
            edgeId: "e1",
            sequenceId: 1,
            released: true,
            startNodeId: "n1",
            endNodeId: "n2",
            length: 2,
            actions: []
          }
        ]
      })
    );

    mqtt.published = [];
    await vi.advanceTimersByTimeAsync(1000);

    expect(mqtt.published).toHaveLength(1);
    expect(JSON.parse(mqtt.published[0]!.payload).agvPosition.x).toBeCloseTo(1);

    await manager.stop();
  });

  it("publishes OFFLINE connection message on stop", async () => {
    const mqtt = new FakeMqttAdapter();
    const manager = new SimulatorManager(
      [
        {
          manufacturer: "Demo",
          serialNumber: "AGV-001",
          version: "2.1.0",
          linearSpeed: 1,
          angularSpeed: 1,
          initialPosition: { x: 0, y: 0, theta: 0, mapId: "virtual-map" },
          actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 }
        }
      ],
      mqtt
    );

    await manager.start();
    mqtt.published = [];
    await manager.stop();

    expect(mqtt.published).toHaveLength(1);
    expect(mqtt.published[0]?.topic).toBe(buildTopic("Demo", "AGV-001", "connection"));
    expect(JSON.parse(mqtt.published[0]!.payload).connectionState).toBe("OFFLINE");
  });
});
