import { NodeMqttAdapter } from "../mqtt/mqtt-adapter.js";
import type { MqttAdapter, MqttEnvelope } from "../mqtt/mqtt-types.js";
import { buildConnectionMessage } from "../protocol/builders/connection-builder.js";
import { buildTopic } from "../protocol/topic.js";
import type { AgvConfig } from "../config/types.js";
import { AgvRuntime } from "./agv-runtime.js";

type MqttAdapterProvider = MqttAdapter | ((config: AgvConfig) => MqttAdapter);

export class SimulatorManager {
  private readonly runtimes = new Map<string, AgvRuntime>();
  private readonly mqttBySerial = new Map<string, MqttAdapter>();
  private readonly tickIntervalMs: number;
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    configs: AgvConfig[],
    mqttAdapter?: MqttAdapterProvider,
    brokerUrl?: string,
    tickIntervalMs = 1000
  ) {
    for (const config of configs) {
      this.runtimes.set(config.serialNumber, new AgvRuntime(config));
      this.mqttBySerial.set(
        config.serialNumber,
        this.createAdapter(config, mqttAdapter, brokerUrl)
      );
    }
    this.tickIntervalMs = tickIntervalMs;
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
          const outgoing = runtime.handleMqttMessage(topic, payload);
          for (const message of outgoing) {
            await mqtt.publish(message);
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
      await mqtt.publish({
        topic: buildTopic(runtime.config.manufacturer, runtime.config.serialNumber, "state"),
        payload: JSON.stringify(stateMessage),
        qos: 0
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
