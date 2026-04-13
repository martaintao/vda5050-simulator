import { describe, expect, it } from "vitest";
import { DashboardStore } from "../../src/server/dashboard-store.js";
import { DashboardWsHub } from "../../src/server/ws-server.js";

describe("ws server", () => {
  it("broadcasts agv snapshot events", () => {
    const store = new DashboardStore();
    const hub = new DashboardWsHub(store);

    const messages: unknown[] = [];
    hub.addConnection({
      send(data: string) {
        messages.push(JSON.parse(data));
      }
    });

    hub.broadcastSnapshot({
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connected: true,
      driving: false,
      paused: false,
      orderId: "",
      orderUpdateId: 0,
      lastNodeId: "",
      position: { x: 0, y: 0, theta: 0, mapId: "virtual-map" },
      errorCount: 0
    });

    expect(messages).toHaveLength(1);
    expect(messages[0]).toEqual({
      type: "agv.snapshot",
      payload: {
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        connected: true,
        driving: false,
        paused: false,
        orderId: "",
        orderUpdateId: 0,
        lastNodeId: "",
        position: { x: 0, y: 0, theta: 0, mapId: "virtual-map" },
        errorCount: 0
      }
    });
  });

  it("sends current snapshots to newly connected clients", () => {
    const store = new DashboardStore();
    store.updateAgv({
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connected: true,
      driving: false,
      paused: false,
      orderId: "",
      orderUpdateId: 0,
      lastNodeId: "",
      position: { x: 0, y: 0, theta: 0, mapId: "virtual-map" },
      errorCount: 0
    });

    const hub = new DashboardWsHub(store);
    const messages: unknown[] = [];
    hub.addConnection({
      send(data: string) {
        messages.push(JSON.parse(data));
      }
    });

    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      type: "agv.snapshot"
    });
  });

  it("broadcasts simulator event messages", () => {
    const store = new DashboardStore();
    const hub = new DashboardWsHub(store);

    const messages: unknown[] = [];
    hub.addConnection({
      send(data: string) {
        messages.push(JSON.parse(data));
      }
    });

    hub.broadcastEvent({
      type: "state",
      topic: "uagv/v2/Demo/AGV-001/state",
      serialNumber: "AGV-001",
      timestamp: "2026-04-13T00:00:00.000Z",
      summary: "state published"
    });

    expect(messages).toHaveLength(1);
    expect(messages[0]).toEqual({
      type: "sim.event",
      payload: {
        type: "state",
        topic: "uagv/v2/Demo/AGV-001/state",
        serialNumber: "AGV-001",
        timestamp: "2026-04-13T00:00:00.000Z",
        summary: "state published"
      }
    });
  });
});
