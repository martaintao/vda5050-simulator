import { describe, expect, it } from "vitest";
import { DashboardStore } from "../../src/server/dashboard-store.js";
import { createHttpHandler } from "../../src/server/http-server.js";

describe("http api", () => {
  it("returns agv list", async () => {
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

    const handler = createHttpHandler(store, "mqtt://localhost:1883");
    const response = await handler(new Request("http://localhost/api/agvs"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toHaveLength(1);
    expect(body[0].serialNumber).toBe("AGV-001");
  });

  it("returns health payload", async () => {
    const store = new DashboardStore();
    const handler = createHttpHandler(store, "mqtt://localhost:1883");

    const response = await handler(new Request("http://localhost/api/health"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.brokerUrl).toBe("mqtt://localhost:1883");
  });

  it("returns single agv details", async () => {
    const store = new DashboardStore();
    store.updateAgv({
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connected: true,
      driving: true,
      paused: false,
      orderId: "order-1",
      orderUpdateId: 1,
      lastNodeId: "n1",
      position: { x: 1, y: 2, theta: 0, mapId: "virtual-map" },
      errorCount: 0
    });

    const handler = createHttpHandler(store, "mqtt://localhost:1883");
    const response = await handler(
      new Request("http://localhost/api/agvs/AGV-001")
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.serialNumber).toBe("AGV-001");
    expect(body.orderId).toBe("order-1");
  });

  it("returns recent events", async () => {
    const store = new DashboardStore();
    store.pushEvent({
      type: "state",
      topic: "uagv/v2/Demo/AGV-001/state",
      serialNumber: "AGV-001",
      timestamp: "2026-04-13T00:00:00.000Z",
      summary: "state published"
    });

    const handler = createHttpHandler(store, "mqtt://localhost:1883");
    const response = await handler(new Request("http://localhost/api/events"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toHaveLength(1);
    expect(body[0].type).toBe("state");
  });

  it("returns 404 for missing agv", async () => {
    const store = new DashboardStore();
    const handler = createHttpHandler(store, "mqtt://localhost:1883");

    const response = await handler(
      new Request("http://localhost/api/agvs/UNKNOWN")
    );

    expect(response.status).toBe(404);
  });
});
