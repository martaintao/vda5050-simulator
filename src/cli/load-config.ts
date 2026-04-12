import { readFile } from "node:fs/promises";
import path from "node:path";
import type { AgvConfig } from "../config/types.js";

export interface SimulatorConfig {
  brokerUrl: string;
  stateIntervalMs: number;
  agvs: AgvConfig[];
}

export async function loadSimulatorConfig(
  filePath: string
): Promise<SimulatorConfig> {
  const absolutePath = path.resolve(filePath);
  const content = await readFile(absolutePath, "utf8");

  return JSON.parse(content) as SimulatorConfig;
}
