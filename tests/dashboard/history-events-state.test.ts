import { describe, expect, it } from "vitest";
import {
  buildHistoryQueryParams,
  paginationToOffset
} from "../../src/dashboard/components/history-events-state.js";

describe("history events state", () => {
  it("buildHistoryQueryParams omits empty fields while setting limit and offset", () => {
    const params = buildHistoryQueryParams({
      serialNumber: "  ",
      eventType: "state",
      from: "",
      to: undefined,
      page: 3,
      pageSize: 25
    });

    expect(params).toEqual({
      type: "state",
      limit: 25,
      offset: 50
    });
  });

  it("paginationToOffset converts page/pageSize to offset", () => {
    expect(paginationToOffset(1, 25)).toBe(0);
    expect(paginationToOffset(4, 25)).toBe(75);
  });
});
