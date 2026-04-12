import { loadSimulatorConfig } from "./cli/load-config.js";
import { SimulatorManager } from "./runtime/simulator-manager.js";
import { createLogger } from "./utils/logger.js";

async function main() {
  const configPath = process.argv[2] ?? "examples/simulator.config.json";
  const config = await loadSimulatorConfig(configPath);
  const manager = new SimulatorManager(
    config.agvs,
    undefined,
    config.brokerUrl,
    config.stateIntervalMs
  );
  const logger = createLogger("simulator");

  await manager.start();

  logger.info("Simulator initialized", {
    agvCount: manager.listRuntimes().length,
    brokerUrl: config.brokerUrl,
    stateIntervalMs: config.stateIntervalMs
  });

  const shutdown = async (signal: string) => {
    logger.info("Simulator stopping", { signal });
    await manager.stop();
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
