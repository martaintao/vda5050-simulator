import { describe, expect, it } from "vitest";
import { buildTopic } from "../../src/protocol/topic.js";

describe("buildTopic", () => {
  it("builds standard VDA5050 topic", () => {
    expect(buildTopic("Demo", "AGV-001", "state")).toBe(
      "uagv/v2/Demo/AGV-001/state"
    );
  });
});
