import { EventRepository } from "../storage/event-repository.js";
import { StateSnapshotRepository } from "../storage/state-snapshot-repository.js";

export function createHistoryHandler(
  events: EventRepository,
  states: StateSnapshotRepository
) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/history/events") {
      const result = events.query({
        serialNumber: url.searchParams.get("serialNumber") ?? undefined,
        type: url.searchParams.get("type") ?? undefined,
        topic: url.searchParams.get("topic") ?? undefined,
        from: url.searchParams.get("from") ?? undefined,
        to: url.searchParams.get("to") ?? undefined,
        limit: url.searchParams.get("limit")
          ? Number(url.searchParams.get("limit"))
          : undefined,
        offset: url.searchParams.get("offset")
          ? Number(url.searchParams.get("offset"))
          : undefined
      });

      return Response.json(result);
    }

    if (url.pathname.startsWith("/api/history/events/")) {
      const id = Number(url.pathname.replace("/api/history/events/", ""));
      const event = events.findById(id);

      if (!event) {
        return new Response("Not Found", { status: 404 });
      }

      return Response.json(event);
    }

    if (url.pathname === "/api/history/states") {
      const result = states.query({
        serialNumber: url.searchParams.get("serialNumber") ?? undefined,
        orderId: url.searchParams.get("orderId") ?? undefined,
        from: url.searchParams.get("from") ?? undefined,
        to: url.searchParams.get("to") ?? undefined,
        limit: url.searchParams.get("limit")
          ? Number(url.searchParams.get("limit"))
          : undefined,
        offset: url.searchParams.get("offset")
          ? Number(url.searchParams.get("offset"))
          : undefined
      });

      return Response.json(result);
    }

    if (url.pathname.startsWith("/api/history/states/")) {
      const id = Number(url.pathname.replace("/api/history/states/", ""));
      const snapshot = states.findById(id);

      if (!snapshot) {
        return new Response("Not Found", { status: 404 });
      }

      return Response.json(snapshot);
    }

    return new Response("Not Found", { status: 404 });
  };
}
