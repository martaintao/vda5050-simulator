import { describe, expect, it } from "vitest";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { createSqliteDatabase } from "../../src/storage/sqlite.js";

describe("sqlite storage", () => {
  it("creates required tables", () => {
    const db = createSqliteDatabase(":memory:");
    const tables = db.listTables();

    expect(tables).toContain("events");
    expect(tables).toContain("state_snapshots");
  });

  it("creates the parent directory for file databases", () => {
    const dir = path.resolve("tmp-test-data");
    const file = path.join(dir, "simulator.db");

    rmSync(dir, { recursive: true, force: true });

    const db = createSqliteDatabase(file);

    expect(existsSync(dir)).toBe(true);
    expect(db.listTables()).toContain("events");

    rmSync(dir, { recursive: true, force: true });
  });
});
