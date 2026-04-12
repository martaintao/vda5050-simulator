import { describe, expect, it, vi } from "vitest";
import { createSchemaRegistry } from "../../src/protocol/schema-registry.js";

describe("schema registry", () => {
  it("rejects invalid timestamp format", () => {
    const registry = createSchemaRegistry();
    const validate = registry.getValidator("connection");

    const valid = validate({
      headerId: 1,
      timestamp: "not-a-timestamp",
      version: "2.1.0",
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connectionState: "ONLINE"
    });

    expect(valid).toBe(false);
  });

  it("validates payload after changing cwd", () => {
    const tmpDir = process.env.TMPDIR ?? "/tmp";
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tmpDir);

    try {
      const registry = createSchemaRegistry();
      const validate = registry.getValidator("connection");

      const valid = validate({
        headerId: 1,
        timestamp: "2026-04-11T00:00:00.000Z",
        version: "2.1.0",
        manufacturer: "Demo",
        serialNumber: "AGV-001",
        connectionState: "ONLINE"
      });

      expect(valid).toBe(true);
    } finally {
      cwdSpy.mockRestore();
    }
  });

  it("validates a minimal connection payload", () => {
    const registry = createSchemaRegistry();
    const validate = registry.getValidator("connection");

    const valid = validate({
      headerId: 1,
      timestamp: "2026-04-11T00:00:00.000Z",
      version: "2.1.0",
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connectionState: "ONLINE"
    });

    expect(valid).toBe(true);
  });
});
