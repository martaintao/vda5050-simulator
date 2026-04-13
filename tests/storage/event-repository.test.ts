import { describe, expect, it } from "vitest";
import { EventRepository } from "../../src/storage/event-repository.js";
import { createSqliteDatabase } from "../../src/storage/sqlite.js";

describe("EventRepository", () => {
  it("persists and queries events", () => {
    const db = createSqliteDatabase(":memory:");
    const repo = new EventRepository(db);

    repo.insert({
      timestamp: "2026-04-13T00:00:00.000Z",
      serialNumber: "AGV-001",
      eventType: "state",
      topic: "uagv/v2/Demo/AGV-001/state",
      summary: "state published",
      payloadJson: "{\"demo\":true}"
    });

    const result = repo.query({ serialNumber: "AGV-001" });

    expect(result.total).toBe(1);
    expect(result.items[0]?.eventType).toBe("state");
  });

  it("filters by event type and returns full payload by id", () => {
    const db = createSqliteDatabase(":memory:");
    const repo = new EventRepository(db);

    repo.insert({
      timestamp: "2026-04-13T00:00:00.000Z",
      serialNumber: "AGV-001",
      eventType: "state",
      topic: "uagv/v2/Demo/AGV-001/state",
      summary: "state published",
      payloadJson: "{\"kind\":\"state\"}"
    });
    repo.insert({
      timestamp: "2026-04-13T00:00:01.000Z",
      serialNumber: "AGV-001",
      eventType: "connection",
      topic: "uagv/v2/Demo/AGV-001/connection",
      summary: "connection ONLINE published",
      payloadJson: "{\"kind\":\"connection\"}"
    });

    const result = repo.query({ type: "connection" });

    expect(result.total).toBe(1);
    expect(result.items[0]?.eventType).toBe("connection");

    const detail = repo.findById(result.items[0]!.id);
    expect(detail?.payloadJson).toBe("{\"kind\":\"connection\"}");
  });
});
