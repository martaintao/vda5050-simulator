import { describe, expect, it } from "vitest";
import { EventRepository } from "../../src/storage/event-repository.js";
import { StateSnapshotRepository } from "../../src/storage/state-snapshot-repository.js";
import { createSqliteDatabase } from "../../src/storage/sqlite.js";
import { createHistoryHandler } from "../../src/server/history-api.js";

describe("history api", () => {
  it("queries historical events", async () => {
    const db = createSqliteDatabase(":memory:");
    const events = new EventRepository(db);
    const states = new StateSnapshotRepository(db);

    events.insert({
      timestamp: "2026-04-13T00:00:00.000Z",
      serialNumber: "AGV-001",
      eventType: "state",
      topic: "uagv/v2/Demo/AGV-001/state",
      summary: "state published",
      payloadJson: "{\"demo\":true}"
    });

    const handler = createHistoryHandler(events, states);
    const response = await handler(
      new Request("http://localhost/api/history/events?serialNumber=AGV-001")
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.total).toBe(1);
    expect(body.items[0].eventType).toBe("state");
  });

  it("queries historical state snapshots", async () => {
    const db = createSqliteDatabase(":memory:");
    const events = new EventRepository(db);
    const states = new StateSnapshotRepository(db);

    states.insert({
      timestamp: "2026-04-13T00:00:00.000Z",
      serialNumber: "AGV-001",
      orderId: "order-1",
      orderUpdateId: 1,
      driving: 1,
      paused: 0,
      lastNodeId: "n1",
      lastNodeSequenceId: 0,
      positionX: 1,
      positionY: 2,
      positionTheta: 0,
      payloadJson: "{\"state\":true}"
    });

    const handler = createHistoryHandler(events, states);
    const response = await handler(
      new Request("http://localhost/api/history/states?serialNumber=AGV-001")
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.total).toBe(1);
    expect(body.items[0].orderId).toBe("order-1");
  });

  it("returns single historical event by id", async () => {
    const db = createSqliteDatabase(":memory:");
    const events = new EventRepository(db);
    const states = new StateSnapshotRepository(db);

    events.insert({
      timestamp: "2026-04-13T00:00:00.000Z",
      serialNumber: "AGV-001",
      eventType: "connection",
      topic: "uagv/v2/Demo/AGV-001/connection",
      summary: "connection ONLINE published",
      payloadJson: "{\"kind\":\"connection\"}"
    });

    const event = events.query({}).items[0]!;
    const handler = createHistoryHandler(events, states);
    const response = await handler(
      new Request(`http://localhost/api/history/events/${event.id}`)
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.id).toBe(event.id);
    expect(body.payloadJson).toBe("{\"kind\":\"connection\"}");
  });
});
