import type { LogLine } from "@/data/tickets";

// A tiny query language for the log search box.
//   status:400  status:4xx  level:warning  service:api  user:<prefix>
//   svix:<prefix>  trace:<prefix>  event:<prefix>  plain words match msg/path/event
export type Term = { field: string | null; value: string };

export function parseQuery(q: string): Term[] {
  return q
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const i = tok.indexOf(":");
      if (i > 0) {
        const field = tok.slice(0, i).toLowerCase();
        if (FIELDS.has(field)) return { field, value: tok.slice(i + 1).toLowerCase() };
      }
      return { field: null, value: tok.toLowerCase() };
    });
}

const FIELDS = new Set(["status", "level", "service", "user", "svix", "trace", "event", "provider"]);

function statusMatches(status: number | null, v: string): boolean {
  if (status == null) return v === "none" || v === "-";
  const m = /^([1-5])xx$/.exec(v);
  if (m) return Math.floor(status / 100) === Number(m[1]);
  return String(status) === v;
}

const pre = (x: string | null, v: string) => (x ?? "").toLowerCase().startsWith(v);

export function matches(line: LogLine, terms: Term[]): boolean {
  return terms.every((t) => {
    switch (t.field) {
      case "status":
        return statusMatches(line.status, t.value);
      case "level":
        return line.level.toLowerCase() === t.value;
      case "service":
        return pre(line.service, t.value);
      case "user":
        return pre(line.user_id, t.value);
      case "svix":
        return pre(line.svix_id, t.value);
      case "trace":
        return pre(line.trace_id, t.value);
      case "event":
        return pre(line.event_type, t.value);
      case "provider":
        return pre(line.provider, t.value);
      default: {
        const hay = `${line.msg} ${line.path ?? ""} ${line.event_type ?? ""} ${line.service}`.toLowerCase();
        return hay.includes(t.value);
      }
    }
  });
}

export function filterLogs(lines: LogLine[], q: string): LogLine[] {
  const terms = parseQuery(q);
  return terms.length ? lines.filter((l) => matches(l, terms)) : lines;
}

export function countBy(lines: LogLine[], key: "status" | "service" | "level"): [string, number][] {
  const m = new Map<string, number>();
  for (const l of lines) {
    const k = l[key] == null ? "-" : String(l[key]);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export function lineId(l: LogLine): string {
  return `${l.ts}|${l.service}|${l.svix_id ?? l.trace_id ?? l.user_id ?? ""}|${l.attempt ?? ""}|${l.msg}`;
}

export function formatLine(l: LogLine): string {
  const parts = [
    l.ts.replace("T", " ").replace(".000Z", "Z"),
    l.level,
    l.service,
    l.status != null ? String(l.status) : "",
    l.method && l.path ? `${l.method} ${l.path}` : "",
    l.user_id ? `user=${l.user_id.slice(0, 8)}` : "",
    l.svix_id ? `svix=${l.svix_id.slice(0, 14)}` : "",
    l.trace_id ? `trace=${l.trace_id.slice(0, 8)}` : "",
    l.event_type ?? "",
    `| ${l.msg}`,
  ];
  return parts.filter(Boolean).join("  ");
}
