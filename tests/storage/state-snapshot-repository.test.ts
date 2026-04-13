import { describe, expect, it } from "vitest";
import { createSqliteDatabase } from "../../src/storage/sqlite.js";
import { StateSnapshotRepository } from "../../src/storage/state-snapshot-repository.js";

describe("StateSnapshotRepository", () => {
  it("persists and queries state snapshots", () => {
    const db = createSqliteDatabase(":memory:");
    const repo = new StateSnapshotRepository(db);

    repo.insert({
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

    const result = repo.query({ serialNumber: "AGV-001" });

    expect(result.total).toBe(1);
    expect(result.items[0]?.orderId).toBe("order-1");
  });

  it("filters by order id and returns full payload by id", () => {
    const db = createSqliteDatabase(":memory:");
    const repo = new StateSnapshotRepository(db);

    repo.insert({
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
      payloadJson: "{\"state\":\"first\"}"
    });
    repo.insert({
      timestamp: "2026-04-13T00:00:01.000Z",
      serialNumber: "AGV-001",
      orderId: "order-2",
      orderUpdateId: 1,
      driving: 0,
      paused: 0,
      lastNodeId: "n2",
      lastNodeSequenceId: 2,
      positionX: 3,
      positionY: 4,
      positionTheta: 0,
      payloadJson: "{\"state\":\"second\"}"
    });

    const result = repo.query({ orderId: "order-2" });

    expect(result.total).toBe(1);
    expect(result.items[0]?.orderId).toBe("order-2");

    const detail = repo.findById(result.items[0]!.id);
    expect(detail?.payloadJson).toBe("{\"state\":\"second\"}");
  });
});
