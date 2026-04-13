import { describe, expect, it } from "vitest";
import { createSqliteDatabase } from "../../src/storage/sqlite.js";

describe("sqlite storage", () => {
  it("creates required tables", () => {
    const db = createSqliteDatabase(":memory:");
    const tables = db.listTables();

    expect(tables).toContain("events");
    expect(tables).toContain("state_snapshots");
  });
});
