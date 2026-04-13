interface EventRecord {
  id: number;
  timestamp: string;
  serialNumber: string;
  eventType: string;
  topic: string;
  summary: string;
  payloadJson: string;
}

interface EventInsertInput {
  timestamp: string;
  serialNumber: string;
  eventType: string;
  topic: string;
  summary: string;
  payloadJson: string;
}

interface EventQueryInput {
  serialNumber?: string;
  type?: string;
  topic?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

interface SqliteDatabaseLike {
  raw: {
    prepare(sql: string): {
      run(...params: unknown[]): unknown;
      get(...params: unknown[]): unknown;
      all(...params: unknown[]): unknown[];
    };
  };
}

export class EventRepository {
  constructor(private readonly db: SqliteDatabaseLike) {}

  insert(input: EventInsertInput): void {
    this.db.raw
      .prepare(
        `INSERT INTO events (
          timestamp,
          serial_number,
          event_type,
          topic,
          summary,
          payload_json
        ) VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.timestamp,
        input.serialNumber,
        input.eventType,
        input.topic,
        input.summary,
        input.payloadJson
      );
  }

  query(input: EventQueryInput): { total: number; items: EventRecord[] } {
    const where: string[] = [];
    const params: unknown[] = [];

    if (input.serialNumber) {
      where.push("serial_number = ?");
      params.push(input.serialNumber);
    }
    if (input.type) {
      where.push("event_type = ?");
      params.push(input.type);
    }
    if (input.topic) {
      where.push("topic = ?");
      params.push(input.topic);
    }
    if (input.from) {
      where.push("timestamp >= ?");
      params.push(input.from);
    }
    if (input.to) {
      where.push("timestamp <= ?");
      params.push(input.to);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const limit = input.limit ?? 100;
    const offset = input.offset ?? 0;

    const totalRow = this.db.raw
      .prepare(`SELECT COUNT(*) as count FROM events ${whereClause}`)
      .get(...params) as { count: number };

    const rows = this.db.raw
      .prepare(
        `SELECT
           id,
           timestamp,
           serial_number as serialNumber,
           event_type as eventType,
           topic,
           summary,
           payload_json as payloadJson
         FROM events
         ${whereClause}
         ORDER BY id DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as EventRecord[];

    return {
      total: totalRow.count,
      items: rows
    };
  }

  findById(id: number): EventRecord | undefined {
    return this.db.raw
      .prepare(
        `SELECT
           id,
           timestamp,
           serial_number as serialNumber,
           event_type as eventType,
           topic,
           summary,
           payload_json as payloadJson
         FROM events
         WHERE id = ?`
      )
      .get(id) as EventRecord | undefined;
  }
}
