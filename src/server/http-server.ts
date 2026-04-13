import { readFile } from "node:fs/promises";
import path from "node:path";
import { DashboardStore } from "./dashboard-store.js";

type HistoryHandler = (request: Request) => Promise<Response>;

export function createHttpHandler(
  store: DashboardStore,
  brokerUrl: string,
  historyHandler?: HistoryHandler
) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({
        status: "ok",
        brokerUrl,
        agvCount: store.listAgvs().length
      });
    }

    if (url.pathname === "/api/agvs") {
      return Response.json(store.listAgvs());
    }

    if (url.pathname.startsWith("/api/agvs/")) {
      const serialNumber = decodeURIComponent(
        url.pathname.replace("/api/agvs/", "")
      );
      const agv = store.getAgv(serialNumber);

      if (!agv) {
        return new Response("Not Found", { status: 404 });
      }

      return Response.json(agv);
    }

    if (url.pathname === "/api/events") {
      return Response.json(store.listEvents());
    }

    if (url.pathname.startsWith("/api/history/") && historyHandler) {
      return historyHandler(request);
    }

    const dashboardRoot = path.resolve("dist/dashboard");
    const filePath =
      url.pathname === "/"
        ? path.join(dashboardRoot, "index.html")
        : path.join(dashboardRoot, url.pathname);

    try {
      const content = await readFile(filePath);
      const contentType = filePath.endsWith(".html")
        ? "text/html; charset=utf-8"
        : filePath.endsWith(".js")
          ? "application/javascript; charset=utf-8"
          : filePath.endsWith(".css")
            ? "text/css; charset=utf-8"
            : "application/octet-stream";

      return new Response(content, {
        status: 200,
        headers: {
          "content-type": contentType
        }
      });
    } catch {
      if (!url.pathname.startsWith("/api/")) {
        try {
          const indexHtml = await readFile(path.join(dashboardRoot, "index.html"));
          return new Response(indexHtml, {
            status: 200,
            headers: {
              "content-type": "text/html; charset=utf-8"
            }
          });
        } catch {
          // fall through
        }
      }
    }

    return new Response("Not Found", { status: 404 });
  };
}
