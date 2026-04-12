export type TopicName =
  | "connection"
  | "factsheet"
  | "instantActions"
  | "order"
  | "state";

export type ConnectionState = "ONLINE" | "OFFLINE" | "CONNECTIONBROKEN";

export interface ConnectionMessage {
  headerId: number;
  timestamp: string;
  version: string;
  manufacturer: string;
  serialNumber: string;
  connectionState: ConnectionState;
}
