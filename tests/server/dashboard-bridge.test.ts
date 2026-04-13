import { describe, expect, it } from "vitest";
import { DashboardStore } from "../../src/server/dashboard-store.js";
import type {
  MqttAdapter,
  MqttConnectOptions,
  MqttEnvelope
} from "../../src/mqtt/mqtt-types.js";
import { buildTopic } from "../../src/protocol/topic.js";
import { SimulatorManager } from "../../src/runtime/simulator-manager.js";
import { EventRepository } from "../../src/storage/event-repository.js";
import { StateSnapshotRepository } from "../../src/storage/state-snapshot-repository.js";
import { createSqliteDatabase } from "../../src/storage/sqlite.js";

class FakeMqttAdapter implements MqttAdapter {
  connected = false;
  onMessage?: (topic: string, payload: string) => void;

  async connect(_options?: MqttConnectOptions): Promise<void> {
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  async publish(_message: MqttEnvelope): Promise<void> {}

  async subscribe(
    _topics: string[],
    onMessage: (topic: string, payload: string) => void
  ): Promise<void> {
    this.onMessage = onMessage;
  }
}

describe("SimulatorManager -> DashboardStore", () => {
  it("writes agv summaries into the dashboard store", () => {
    const store = new DashboardStore();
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
      undefined,
      undefined,
      1000,
      store
    );

    expect(manager.listRuntimes()).toHaveLength(1);
    expect(store.listAgvs()).toHaveLength(1);
    expect(store.getAgv("AGV-001")?.serialNumber).toBe("AGV-001");
  });

  it("writes recent simulator events into the dashboard store", async () => {
    const store = new DashboardStore();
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
      1000,
      store
    );

    await manager.start();
    await mqtt.onMessage?.(
      buildTopic("Demo", "AGV-001", "instantActions"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-13T00:00:00.000Z",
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

    const events = store.listEvents();
    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(events.some((event) => event.type === "state")).toBe(true);
    expect(events.some((event) => event.type === "connection")).toBe(true);
  });

  it("persists events and state snapshots into sqlite repositories", async () => {
    const store = new DashboardStore();
    const mqtt = new FakeMqttAdapter();
    const db = createSqliteDatabase(":memory:");
    const events = new EventRepository(db);
    const snapshots = new StateSnapshotRepository(db);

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
      1000,
      store,
      events,
      snapshots
    );

    await manager.start();
    await mqtt.onMessage?.(
      buildTopic("Demo", "AGV-001", "instantActions"),
      JSON.stringify({
        headerId: 1,
        timestamp: "2026-04-13T00:00:00.000Z",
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
    await manager.tick(1);

    expect(events.query({ serialNumber: "AGV-001" }).total).toBeGreaterThan(0);
    expect(
      snapshots.query({ serialNumber: "AGV-001" }).total
    ).toBeGreaterThan(0);
  });
});
