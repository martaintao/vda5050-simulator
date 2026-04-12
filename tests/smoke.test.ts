import { describe, expect, it } from "vitest";
import { createLogger } from "../src/utils/logger.js";

describe("smoke", () => {
  it("creates a default logger", () => {
    const logger = createLogger("simulator");

    expect(logger.info).toBeTypeOf("function");
    expect(logger.error).toBeTypeOf("function");
  });
});
