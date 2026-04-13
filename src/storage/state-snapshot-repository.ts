interface StateSnapshotRecord {
  id: number;
  timestamp: string;
  serialNumber: string;
  orderId: string;
  orderUpdateId: number;
  driving: number;
  paused: number | null;
  lastNodeId: string;
  lastNodeSequenceId: number;
  positionX: number | null;
  positionY: number | null;
  positionTheta: number | null;
  payloadJson: string;
}

interface StateSnapshotInsertInput {
  timestamp: string;
  serialNumber: string;
  orderId: string;
  orderUpdateId: number;
  driving: number;
  paused: number | null;
  lastNodeId: string;
  lastNodeSequenceId: number;
  positionX: number | null;
  positionY: number | null;
  positionTheta: number | null;
  payloadJson: string;
}

interface StateSnapshotQueryInput {
  serialNumber?: string;
  orderId?: string;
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

export class StateSnapshotRepository {
  constructor(private readonly db: SqliteDatabaseLike) {}

  insert(input: StateSnapshotInsertInput): void {
    this.db.raw
      .prepare(
        `INSERT INTO state_snapshots (
          timestamp,
          serial_number,
          order_id,
          order_update_id,
          driving,
          paused,
          last_node_id,
          last_node_sequence_id,
          position_x,
          position_y,
          position_theta,
          payload_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.timestamp,
        input.serialNumber,
        input.orderId,
        input.orderUpdateId,
        input.driving,
        input.paused,
        input.lastNodeId,
        input.lastNodeSequenceId,
        input.positionX,
        input.positionY,
        input.positionTheta,
        input.payloadJson
      );
  }

  query(input: StateSnapshotQueryInput): {
    total: number;
    items: StateSnapshotRecord[];
  } {
    const where: string[] = [];
    const params: unknown[] = [];

    if (input.serialNumber) {
      where.push("serial_number = ?");
      params.push(input.serialNumber);
    }
    if (input.orderId) {
      where.push("order_id = ?");
      params.push(input.orderId);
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
      .prepare(`SELECT COUNT(*) as count FROM state_snapshots ${whereClause}`)
      .get(...params) as { count: number };

    const rows = this.db.raw
      .prepare(
        `SELECT
           id,
           timestamp,
           serial_number as serialNumber,
           order_id as orderId,
           order_update_id as orderUpdateId,
           driving,
           paused,
           last_node_id as lastNodeId,
           last_node_sequence_id as lastNodeSequenceId,
           position_x as positionX,
           position_y as positionY,
           position_theta as positionTheta,
           payload_json as payloadJson
         FROM state_snapshots
         ${whereClause}
         ORDER BY id DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as StateSnapshotRecord[];

    return {
      total: totalRow.count,
      items: rows
    };
  }

  findById(id: number): StateSnapshotRecord | undefined {
    return this.db.raw
      .prepare(
        `SELECT
           id,
           timestamp,
           serial_number as serialNumber,
           order_id as orderId,
           order_update_id as orderUpdateId,
           driving,
           paused,
           last_node_id as lastNodeId,
           last_node_sequence_id as lastNodeSequenceId,
           position_x as positionX,
           position_y as positionY,
           position_theta as positionTheta,
           payload_json as payloadJson
         FROM state_snapshots
         WHERE id = ?`
      )
      .get(id) as StateSnapshotRecord | undefined;
  }
}
