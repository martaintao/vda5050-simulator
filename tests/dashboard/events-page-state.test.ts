import { describe, expect, it } from "vitest";
import {
  hasActiveEventFilters,
  syncDisplayedEvents
} from "../../src/dashboard/components/events-page-state.js";
import type { DashboardEvent } from "../../src/dashboard/types.js";

function makeEvent(summary: string): DashboardEvent {
  return {
    type: "state",
    topic: "uagv/v2/Demo/AGV-001/state",
    serialNumber: "AGV-001",
    timestamp: "2026-04-13T00:00:00.000Z",
    summary
  };
}

describe("events page state", () => {
  it("detects when filters are active", () => {
    expect(hasActiveEventFilters({})).toBe(false);
    expect(hasActiveEventFilters({ eventType: "state" })).toBe(true);
    expect(hasActiveEventFilters({ serialNumber: "AGV-001" })).toBe(true);
  });

  it("keeps current results while filters are active", () => {
    const currentResults = [makeEvent("filtered-result")];
    const incomingLiveEvents = [makeEvent("live-result")];

    const next = syncDisplayedEvents(incomingLiveEvents, currentResults, {
      eventType: "state"
    });

    expect(next).toEqual(currentResults);
  });

  it("refreshes from live events when filters are cleared", () => {
    const currentResults = [makeEvent("filtered-result")];
    const incomingLiveEvents = [makeEvent("live-result")];

    const next = syncDisplayedEvents(incomingLiveEvents, currentResults, {});

    expect(next).toEqual(incomingLiveEvents);
  });
});
