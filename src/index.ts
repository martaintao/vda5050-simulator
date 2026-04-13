import { createServer } from "node:http";
import { loadSimulatorConfig } from "./cli/load-config.js";
import { createHttpHandler } from "./server/http-server.js";
import { DashboardStore } from "./server/dashboard-store.js";
import { createHistoryHandler } from "./server/history-api.js";
import { DashboardWsHub, attachDashboardWsServer } from "./server/ws-server.js";
import { SimulatorManager } from "./runtime/simulator-manager.js";
import { EventRepository } from "./storage/event-repository.js";
import { StateSnapshotRepository } from "./storage/state-snapshot-repository.js";
import { createSqliteDatabase } from "./storage/sqlite.js";
import { createLogger } from "./utils/logger.js";

async function main() {
  const configPath = process.argv[2] ?? "examples/simulator.config.json";
  const config = await loadSimulatorConfig(configPath);
  const dashboardStore = new DashboardStore();
  const sqlite = createSqliteDatabase("data/simulator.db");
  const eventRepository = new EventRepository(sqlite);
  const stateSnapshotRepository = new StateSnapshotRepository(sqlite);
  const manager = new SimulatorManager(
    config.agvs,
    undefined,
    config.brokerUrl,
    config.stateIntervalMs,
    dashboardStore,
    eventRepository,
    stateSnapshotRepository
  );
  const logger = createLogger("simulator");
  const port = Number(process.env.PORT ?? 3000);

  await manager.start();
  const historyHandler = createHistoryHandler(
    eventRepository,
    stateSnapshotRepository
  );
  const httpHandler = createHttpHandler(
    dashboardStore,
    config.brokerUrl,
    historyHandler
  );
  const server = createServer(async (req, res) => {
    const protocol = req.headers.host?.startsWith("localhost") ? "http" : "http";
    const request = new Request(
      `${protocol}://${req.headers.host}${req.url}`,
      {
        method: req.method,
        headers: req.headers as Record<string, string>
      }
    );
    const response = await httpHandler(request);

    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    const buffer = Buffer.from(await response.arrayBuffer());
    res.end(buffer);
  });
  const wsHub = new DashboardWsHub(dashboardStore);
  const wsServer = attachDashboardWsServer(server, wsHub);

  await new Promise<void>((resolve) => {
    server.listen(port, () => resolve());
  });

  logger.info("Simulator initialized", {
    agvCount: manager.listRuntimes().length,
    brokerUrl: config.brokerUrl,
    stateIntervalMs: config.stateIntervalMs,
    dashboardUrl: `http://localhost:${port}`
  });

  const shutdown = async (signal: string) => {
    logger.info("Simulator stopping", { signal });
    await manager.stop();
    wsHub.close();
    wsServer.close();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
    process.exit(0);
  };

  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}

main().catch((error) => {
  process.stderr.write(
    `${error instanceof Error ? error.message : String(error)}\n`
  );
  process.exitCode = 1;
});
