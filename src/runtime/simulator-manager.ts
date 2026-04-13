import { NodeMqttAdapter } from "../mqtt/mqtt-adapter.js";
import type { MqttAdapter, MqttEnvelope } from "../mqtt/mqtt-types.js";
import { buildConnectionMessage } from "../protocol/builders/connection-builder.js";
import { buildTopic } from "../protocol/topic.js";
import { DashboardStore } from "../server/dashboard-store.js";
import { toIsoTimestamp } from "../utils/time.js";
import type { AgvConfig } from "../config/types.js";
import { AgvRuntime } from "./agv-runtime.js";

type MqttAdapterProvider = MqttAdapter | ((config: AgvConfig) => MqttAdapter);

export class SimulatorManager {
  private readonly runtimes = new Map<string, AgvRuntime>();
  private readonly mqttBySerial = new Map<string, MqttAdapter>();
  private readonly tickIntervalMs: number;
  private readonly dashboardStore?: DashboardStore;
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    configs: AgvConfig[],
    mqttAdapter?: MqttAdapterProvider,
    brokerUrl?: string,
    tickIntervalMs = 1000,
    dashboardStore?: DashboardStore
  ) {
    for (const config of configs) {
      const runtime = new AgvRuntime(config);
      this.runtimes.set(config.serialNumber, runtime);
      this.mqttBySerial.set(
        config.serialNumber,
        this.createAdapter(config, mqttAdapter, brokerUrl)
      );
      dashboardStore?.updateAgv(runtime.getSummary(false));
    }
    this.tickIntervalMs = tickIntervalMs;
    this.dashboardStore = dashboardStore;
  }

  getRuntime(serialNumber: string): AgvRuntime | undefined {
    return this.runtimes.get(serialNumber);
  }

  listRuntimes(): AgvRuntime[] {
    return [...this.runtimes.values()];
  }

  async start(): Promise<void> {
    for (const runtime of this.listRuntimes()) {
      const mqtt = this.mqttBySerial.get(runtime.config.serialNumber);
      if (!mqtt) {
        continue;
      }

      const connectionTopic = buildTopic(
        runtime.config.manufacturer,
        runtime.config.serialNumber,
        "connection"
      );
      const connectionBroken = this.buildConnectionEnvelope(
        runtime,
        "CONNECTIONBROKEN"
      );
      await mqtt.connect({
        will: {
          ...connectionBroken,
          topic: connectionTopic,
          qos: 1,
          retain: true
        }
      });

      await mqtt.publish(
        this.buildConnectionEnvelope(runtime, "ONLINE")
      );
      this.dashboardStore?.updateAgv(runtime.getSummary(true));
      this.dashboardStore?.pushEvent({
        type: "connection",
        topic: connectionTopic,
        serialNumber: runtime.config.serialNumber,
        timestamp: toIsoTimestamp(),
        summary: "connection ONLINE published"
      });

      await mqtt.subscribe(
        [
          buildTopic(runtime.config.manufacturer, runtime.config.serialNumber, "order"),
          buildTopic(
            runtime.config.manufacturer,
            runtime.config.serialNumber,
            "instantActions"
          )
        ],
        async (topic, payload) => {
          this.dashboardStore?.pushEvent({
            type: topic.endsWith("/order") ? "order" : "instantActions",
            topic,
            serialNumber: runtime.config.serialNumber,
            timestamp: toIsoTimestamp(),
            summary: `received ${topic.split("/").at(-1)}`
          });

          const outgoing = runtime.handleMqttMessage(topic, payload);
          for (const message of outgoing) {
            await mqtt.publish(message);
            this.dashboardStore?.pushEvent({
              type: message.topic.split("/").at(-1) ?? "message",
              topic: message.topic,
              serialNumber: runtime.config.serialNumber,
              timestamp: toIsoTimestamp(),
              summary: `published ${message.topic.split("/").at(-1)}`
            });
          }
        }
      );
    }

    this.timer = setInterval(() => {
      void this.tick(this.tickIntervalMs / 1000);
    }, this.tickIntervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }

    for (const runtime of this.listRuntimes()) {
      const mqtt = this.mqttBySerial.get(runtime.config.serialNumber);
      if (!mqtt) {
        continue;
      }

      await mqtt.publish(this.buildConnectionEnvelope(runtime, "OFFLINE"));
      this.dashboardStore?.updateAgv(runtime.getSummary(false));
      this.dashboardStore?.pushEvent({
        type: "connection",
        topic: buildTopic(
          runtime.config.manufacturer,
          runtime.config.serialNumber,
          "connection"
        ),
        serialNumber: runtime.config.serialNumber,
        timestamp: toIsoTimestamp(),
        summary: "connection OFFLINE published"
      });
      await mqtt.disconnect();
    }
  }

  async tick(deltaSeconds: number): Promise<void> {
    for (const runtime of this.listRuntimes()) {
      const mqtt = this.mqttBySerial.get(runtime.config.serialNumber);
      if (!mqtt) {
        continue;
      }

      runtime.tick(deltaSeconds);

      const stateMessage = runtime.buildStateMessage();
      this.dashboardStore?.updateAgv(runtime.getSummary(true));
      await mqtt.publish({
        topic: buildTopic(runtime.config.manufacturer, runtime.config.serialNumber, "state"),
        payload: JSON.stringify(stateMessage),
        qos: 0
      });
      this.dashboardStore?.pushEvent({
        type: "state",
        topic: buildTopic(runtime.config.manufacturer, runtime.config.serialNumber, "state"),
        serialNumber: runtime.config.serialNumber,
        timestamp: toIsoTimestamp(),
        summary: "state published"
      });
    }
  }

  private createAdapter(
    config: AgvConfig,
    mqttAdapter: MqttAdapterProvider | undefined,
    brokerUrl: string | undefined
  ): MqttAdapter {
    if (typeof mqttAdapter === "function") {
      return mqttAdapter(config);
    }

    if (mqttAdapter) {
      return mqttAdapter;
    }

    return new NodeMqttAdapter(brokerUrl ?? "mqtt://localhost:1883");
  }

  private buildConnectionEnvelope(
    runtime: AgvRuntime,
    connectionState: "ONLINE" | "OFFLINE" | "CONNECTIONBROKEN"
  ): MqttEnvelope {
    return {
      topic: buildTopic(
        runtime.config.manufacturer,
        runtime.config.serialNumber,
        "connection"
      ),
      payload: JSON.stringify(
        buildConnectionMessage({
          headerId: 1,
          version: runtime.config.version,
          manufacturer: runtime.config.manufacturer,
          serialNumber: runtime.config.serialNumber,
          connectionState
        })
      ),
      qos: 1,
      retain: true
    };
  }
}
