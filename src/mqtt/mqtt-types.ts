export interface MqttEnvelope {
  topic: string;
  payload: string;
  retain?: boolean;
  qos?: 0 | 1;
}

export interface MqttConnectOptions {
  will?: MqttEnvelope;
}

export interface MqttAdapter {
  connect(options?: MqttConnectOptions): Promise<void>;
  disconnect(): Promise<void>;
  publish(message: MqttEnvelope): Promise<void>;
  subscribe(
    topics: string[],
    onMessage: (topic: string, payload: string) => void
  ): Promise<void>;
}
