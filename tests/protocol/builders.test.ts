import { describe, expect, it } from "vitest";
import { buildConnectionMessage } from "../../src/protocol/builders/connection-builder.js";
import { buildFactsheet } from "../../src/protocol/builders/factsheet-builder.js";
import { buildInitialStateMessage } from "../../src/protocol/builders/state-builder.js";
import { createSchemaRegistry } from "../../src/protocol/schema-registry.js";

describe("connection builder", () => {
  it("builds ONLINE connection payload", () => {
    const message = buildConnectionMessage({
      headerId: 1,
      version: "2.1.0",
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connectionState: "ONLINE"
    });

    expect(message.connectionState).toBe("ONLINE");
    expect(message.headerId).toBe(1);

    const registry = createSchemaRegistry();
    const validate = registry.getValidator("connection");
    expect(validate(message)).toBe(true);
  });
});

describe("state builder", () => {
  it("builds a minimal valid state payload", () => {
    const message = buildInitialStateMessage({
      headerId: 1,
      version: "2.1.0",
      manufacturer: "Demo",
      serialNumber: "AGV-001"
    });

    expect(message.driving).toBe(false);
    expect(message.operatingMode).toBe("AUTOMATIC");

    const registry = createSchemaRegistry();
    const validate = registry.getValidator("state");
    expect(validate(message)).toBe(true);
  });
});

describe("factsheet builder", () => {
  it("builds a minimal valid factsheet payload", () => {
    const message = buildFactsheet({
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      version: "2.1.0",
      linearSpeed: 1.2,
      angularSpeed: 1.57,
      initialPosition: {
        x: 0,
        y: 0,
        theta: 0,
        mapId: "virtual-map"
      },
      actionDurations: {
        lift: 3,
        lower: 3,
        wait: 5,
        pick: 8,
        drop: 8
      }
    });

    expect(message.version).toBe("2.1.0");
    expect(message.manufacturer).toBe("Demo");

    const registry = createSchemaRegistry();
    const validate = registry.getValidator("factsheet");
    expect(validate(message)).toBe(true);
  });
});
