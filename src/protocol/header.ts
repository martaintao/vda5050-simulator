import type { TopicName } from "./messages.js";

export class HeaderSequence {
  private counters = new Map<TopicName, number>();

  next(topic: TopicName): number {
    const value = (this.counters.get(topic) ?? 0) + 1;
    this.counters.set(topic, value);
    return value;
  }
}
