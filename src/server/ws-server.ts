import { DashboardStore } from "./dashboard-store.js";
import type { AgvSummary, DashboardEvent } from "./types.js";
import { WebSocketServer } from "ws";
import type { Server as HttpServer, IncomingMessage } from "node:http";

interface WsConnection {
  send(data: string): void;
}

export class DashboardWsHub {
  private readonly connections = new Set<WsConnection>();
  private readonly unsubscribe: () => void;

  constructor(private readonly store: DashboardStore) {
    this.unsubscribe = this.store.subscribe({
      onAgvUpdate: (snapshot) => this.broadcastSnapshot(snapshot),
      onEvent: (event) => this.broadcastEvent(event)
    });
  }

  addConnection(connection: WsConnection): void {
    this.connections.add(connection);

    for (const agv of this.store.listAgvs()) {
      connection.send(
        JSON.stringify({
          type: "agv.snapshot",
          payload: agv
        })
      );
    }
  }

  removeConnection(connection: WsConnection): void {
    this.connections.delete(connection);
  }

  broadcastSnapshot(snapshot: AgvSummary): void {
    this.broadcast({
      type: "agv.snapshot",
      payload: snapshot
    });
  }

  broadcastEvent(event: DashboardEvent): void {
    this.broadcast({
      type: "sim.event",
      payload: event
    });
  }

  private broadcast(payload: unknown): void {
    const message = JSON.stringify(payload);
    for (const connection of this.connections) {
      connection.send(message);
    }
  }

  close(): void {
    this.unsubscribe();
    this.connections.clear();
  }
}

export function attachDashboardWsServer(
  server: HttpServer,
  hub: DashboardWsHub
) {
  const wsServer = new WebSocketServer({ noServer: true });

  wsServer.on("connection", (socket) => {
    hub.addConnection({
      send(data: string) {
        socket.send(data);
      }
    });

    socket.on("close", () => {
      hub.removeConnection({
        send(data: string) {
          socket.send(data);
        }
      });
    });
  });

  server.on("upgrade", (request: IncomingMessage, socket, head) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname !== "/ws") {
      socket.destroy();
      return;
    }

    wsServer.handleUpgrade(request, socket, head, (client) => {
      wsServer.emit("connection", client, request);
    });
  });

  return wsServer;
}
