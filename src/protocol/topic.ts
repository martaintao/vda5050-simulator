import type { TopicName } from "./messages.js";

export function buildTopic(
  manufacturer: string,
  serialNumber: string,
  topic: TopicName
): string {
  return `uagv/v2/${manufacturer}/${serialNumber}/${topic}`;
}
