import mqtt, { type MqttClient } from "mqtt";
import type {
  MqttAdapter,
  MqttConnectOptions,
  MqttEnvelope
} from "./mqtt-types.js";

export class NodeMqttAdapter implements MqttAdapter {
  private client?: MqttClient;

  constructor(private readonly brokerUrl: string) {}

  async connect(options?: MqttConnectOptions): Promise<void> {
    this.client = mqtt.connect(this.brokerUrl, {
      will: options?.will
        ? {
            topic: options.will.topic,
            payload: options.will.payload,
            qos: options.will.qos ?? 0,
            retain: options.will.retain ?? false
          }
        : undefined
    });

    await new Promise<void>((resolve, reject) => {
      this.client?.once("connect", () => resolve());
      this.client?.once("error", (error) => reject(error));
    });
  }

  async disconnect(): Promise<void> {
    if (!this.client) {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      this.client?.end(false, {}, (error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }

  async publish(message: MqttEnvelope): Promise<void> {
    if (!this.client) {
      throw new Error("MQTT client not connected");
    }

    await new Promise<void>((resolve, reject) => {
      this.client?.publish(
        message.topic,
        message.payload,
        { qos: message.qos, retain: message.retain },
        (error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        }
      );
    });
  }

  async subscribe(
    topics: string[],
    onMessage: (topic: string, payload: string) => void
  ): Promise<void> {
    if (!this.client) {
      throw new Error("MQTT client not connected");
    }

    this.client.on("message", (topic, payload) => {
      onMessage(topic, payload.toString("utf8"));
    });

    await new Promise<void>((resolve, reject) => {
      this.client?.subscribe(topics, (error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
}
