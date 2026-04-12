import type { ConnectionMessage } from "../messages.js";
import { toIsoTimestamp } from "../../utils/time.js";

export type ConnectionMessageInput = Omit<ConnectionMessage, "timestamp"> & {
  timestamp?: string;
};

export function buildConnectionMessage(
  input: ConnectionMessageInput
): ConnectionMessage {
  return {
    ...input,
    timestamp: input.timestamp ?? toIsoTimestamp()
  };
}
