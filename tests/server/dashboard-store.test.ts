import { describe, expect, it } from "vitest";
import { DashboardStore } from "../../src/server/dashboard-store.js";

const baseAgv = {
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
};

const makeEvent = (index: number) => ({
  type: "state",
  topic: `uagv/v2/Demo/AGV-001/state`,
  serialNumber: "AGV-001",
  timestamp: new Date(2026, 0, 1, 0, 0, index).toISOString(),
  summary: `event-${index}`
});

describe("DashboardStore", () => {
  it("records a single AGV summary and an event", () => {
    const store = new DashboardStore();

    store.updateAgv(baseAgv);
    store.pushEvent(makeEvent(0));

    expect(store.listAgvs()).toHaveLength(1);
    expect(store.listEvents()).toHaveLength(1);
  });

  it("keeps only the latest 200 events", () => {
    const store = new DashboardStore();

    for (let i = 0; i < 250; i += 1) {
      store.pushEvent(makeEvent(i));
    }

    const events = store.listEvents();

    expect(events).toHaveLength(200);
    expect(events[0].summary).toBe("event-50");
    expect(events[events.length - 1].summary).toBe("event-249");
  });
});
