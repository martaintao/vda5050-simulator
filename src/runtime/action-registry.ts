import type { ActionDurationConfig } from "../config/types.js";

export interface ActionParameter {
  key: string;
  value: unknown;
}

export function resolveActionDuration(
  actionType: string,
  durations: ActionDurationConfig,
  parameters?: ActionParameter[]
): number {
  if (actionType === "wait") {
    const durationParameter = parameters?.find((entry) => entry.key === "duration");
    if (typeof durationParameter?.value === "number") {
      return durationParameter.value;
    }
  }

  switch (actionType) {
    case "lift":
      return durations.lift;
    case "lower":
      return durations.lower;
    case "pick":
      return durations.pick;
    case "drop":
      return durations.drop;
    case "wait":
      return durations.wait;
    default:
      throw new Error(`Unsupported action type: ${actionType}`);
  }
}
