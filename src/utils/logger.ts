type LogLevel = "info" | "warn" | "error" | "debug";

function safeSerialize(value: unknown, seen = new WeakSet()) {
  if (value === null || typeof value === "undefined") return String(value);
  if (typeof value === "bigint") return `${value}n`;
  if (typeof value === "symbol") return value.toString();
  if (typeof value === "object") {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);
    try {
      return JSON.stringify(value, (_key, child) => {
        if (typeof child === "bigint") return `${child}n`;
        if (typeof child === "symbol") return child.toString();
        return child;
      }) ?? "[Unserializable]";
    } catch {
      return "[Unserializable]";
    } finally {
      seen.delete(value);
    }
  }
  return String(value);
}

function joinMeta(meta: unknown[]) {
  if (!meta.length) return "";
  return " " + meta.map((value) => safeSerialize(value)).join(" ");
}

function createWriter(level: LogLevel) {
  const destination = level === "error" || level === "warn" ? process.stderr : process.stdout;
  return (scope: string, message: string, ...meta: unknown[]) => {
    const timestamp = new Date().toISOString();
    destination.write(`[${timestamp}] [${scope}] [${level}] ${message}${joinMeta(meta)}\n`);
  };
}

export function createLogger(scope: string) {
  return {
    info: (message: string, ...meta: unknown[]) => createWriter("info")(scope, message, ...meta),
    warn: (message: string, ...meta: unknown[]) => createWriter("warn")(scope, message, ...meta),
    error: (message: string, ...meta: unknown[]) => createWriter("error")(scope, message, ...meta),
    debug: (message: string, ...meta: unknown[]) => createWriter("debug")(scope, message, ...meta)
  };
}
