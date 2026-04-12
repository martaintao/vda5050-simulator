import { describe, expect, it } from "vitest";
import { BehaviorEngine } from "../../src/runtime/behavior-engine.js";

describe("BehaviorEngine", () => {
  it("calculates edge travel duration from length and speed", () => {
    const engine = new BehaviorEngine({ linearSpeed: 2, angularSpeed: 1 });

    expect(engine.calculateTravelDuration(10)).toBe(5);
  });

  it("calculates rotation duration from radians and angular speed", () => {
    const engine = new BehaviorEngine({ linearSpeed: 2, angularSpeed: 2 });

    expect(engine.calculateRotationDuration(Math.PI)).toBeCloseTo(Math.PI / 2);
  });
});
