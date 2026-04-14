import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const CREATE_EVENTS_TABLE = `
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    serial_number TEXT NOT NULL,
    event_type TEXT NOT NULL,
    topic TEXT NOT NULL,
    summary TEXT NOT NULL,
    payload_json TEXT NOT NULL
  )
`;

const CREATE_STATE_SNAPSHOTS_TABLE = `
  CREATE TABLE IF NOT EXISTS state_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    serial_number TEXT NOT NULL,
    order_id TEXT NOT NULL,
    order_update_id INTEGER NOT NULL,
    driving INTEGER NOT NULL,
    paused INTEGER,
    last_node_id TEXT NOT NULL,
    last_node_sequence_id INTEGER NOT NULL,
    position_x REAL,
    position_y REAL,
    position_theta REAL,
    payload_json TEXT NOT NULL
  )
`;

export function createSqliteDatabase(filename: string) {
  if (filename !== ":memory:") {
    mkdirSync(path.dirname(filename), { recursive: true });
  }

  const db = new Database(filename);

  db.exec(CREATE_EVENTS_TABLE);
  db.exec(CREATE_STATE_SNAPSHOTS_TABLE);

  return {
    raw: db,
    listTables(): string[] {
      const rows = db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
        )
        .all() as Array<{ name: string }>;

      return rows.map((row) => row.name);
    }
  };
}
