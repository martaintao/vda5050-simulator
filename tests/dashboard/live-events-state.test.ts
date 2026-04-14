import { describe, expect, it } from "vitest";
import {
  filterLiveEvents,
  hasActiveLiveFilters
} from "../../src/dashboard/components/live-events-state.js";
import type { DashboardEvent } from "../../src/dashboard/types.js";

function makeEvent(overrides: Partial<DashboardEvent> = {}): DashboardEvent {
  return {
    type: "state",
    topic: "uagv/v2/Demo/AGV-001/state",
    serialNumber: "AGV-001",
    timestamp: "2026-04-13T00:00:00.000Z",
    summary: "State updated",
    ...overrides
  };
}

describe("live events state", () => {
  it("detects when live filters are active", () => {
    expect(hasActiveLiveFilters({})).toBe(false);
    expect(hasActiveLiveFilters({ keyword: "   " })).toBe(false);
    expect(hasActiveLiveFilters({ serialNumber: "AGV-001" })).toBe(true);
    expect(hasActiveLiveFilters({ eventType: "state" })).toBe(true);
    expect(hasActiveLiveFilters({ keyword: "battery" })).toBe(true);
  });

  it("filters live events by serial number and type", () => {
    const events = [
      makeEvent({ serialNumber: "AGV-001", type: "state" }),
      makeEvent({ serialNumber: "AGV-001", type: "order" }),
      makeEvent({ serialNumber: "AGV-002", type: "state" })
    ];

    const next = filterLiveEvents(events, {
      serialNumber: "AGV-001",
      eventType: "state"
    });

    expect(next).toEqual([events[0]]);
  });

  it("matches keywords against topic and summary case-insensitively", () => {
    const events = [
      makeEvent({
        topic: "uagv/v2/Demo/AGV-001/AlertStream",
        summary: "State updated"
      }),
      makeEvent({
        topic: "uagv/v2/Demo/AGV-002/state",
        summary: "Operator raised ALERT"
      }),
      makeEvent({
        topic: "uagv/v2/Demo/AGV-003/state",
        summary: "Battery nominal"
      })
    ];

    const next = filterLiveEvents(events, { keyword: "alert" });

    expect(next).toEqual([events[0], events[1]]);
  });
});
