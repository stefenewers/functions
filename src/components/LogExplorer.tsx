"use client";

import { useMemo, useState } from "react";
import type { Ticket } from "@/data/tickets";
import { countBy, filterLogs, formatLine, lineId } from "@/lib/logquery";

const LEVEL_STYLE: Record<string, string> = {
  error: "text-bad",
  warning: "text-warn",
  info: "text-muted",
};

export default function LogExplorer({
  ticket,
  pinned,
  togglePin,
}: {
  ticket: Ticket;
  pinned: string[];
  togglePin: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [showRead, setShowRead] = useState(false);
  const rows = useMemo(() => filterLogs(ticket.logs, q), [ticket.logs, q]);
  const byStatus = useMemo(() => countBy(rows, "status"), [rows]);
  const byService = useMemo(() => countBy(rows, "service"), [rows]);

  return (
    <div className="grid gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 rounded-lg border border-line bg-panel">
        <div className="space-y-2 border-b border-line p-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search logs: status:4xx  user:a47f  svix:msg_716  event:provider.  level:warning  or any word"
            className="w-full rounded-md border border-line bg-code px-3 py-2 font-mono text-[13px] outline-none focus:border-accent"
            spellCheck={false}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {ticket.queries.map((s) => (
              <button
                key={s.q}
                onClick={() => setQ(s.q)}
                className={`rounded-full border px-2.5 py-0.5 text-xs ${
                  q === s.q ? "border-accent bg-accent-soft text-accent" : "border-line hover:bg-panel-2"
                }`}
              >
                {s.label}
              </button>
            ))}
            {q && (
              <button onClick={() => setQ("")} className="px-2 text-xs text-muted underline">
                clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11.5px] text-muted">
            <span>
              <span className="font-semibold text-text">{rows.length}</span> of {ticket.logs.length} lines
            </span>
            <span>status: {byStatus.map(([k, n]) => `${k}×${n}`).join("  ")}</span>
            <span>service: {byService.map(([k, n]) => `${k}×${n}`).join("  ")}</span>
          </div>
        </div>
        <ul className="max-h-[520px] overflow-auto font-mono text-[12px] leading-5">
          {rows.slice(0, 400).map((l) => {
            const id = lineId(l);
            const isPinned = pinned.includes(id);
            return (
              <li key={id} className={`border-b border-line/70 ${isPinned ? "bg-accent-soft" : ""}`}>
                <div className="flex items-start gap-2 px-3 py-1">
                  <button
                    onClick={() => togglePin(id)}
                    title={isPinned ? "Unpin from case notes" : "Pin to case notes"}
                    className={`mt-0.5 shrink-0 rounded px-1 text-[11px] ${
                      isPinned ? "bg-accent text-white" : "border border-line text-muted hover:text-text"
                    }`}
                  >
                    {isPinned ? "pinned" : "pin"}
                  </button>
                  <button
                    onClick={() => setOpen(open === id ? null : id)}
                    className={`min-w-0 flex-1 whitespace-pre-wrap break-all text-left ${LEVEL_STYLE[l.level] ?? ""} ${
                      l.status && l.status >= 400 ? "!text-bad" : ""
                    }`}
                  >
                    {formatLine(l)}
                  </button>
                </div>
                {open === id && (
                  <pre className="mx-3 mb-2 overflow-auto rounded-md bg-code p-2 text-[11.5px] text-text">
                    {JSON.stringify(l, null, 2)}
                  </pre>
                )}
              </li>
            );
          })}
          {rows.length === 0 && <li className="px-3 py-6 text-center text-muted">No lines match.</li>}
        </ul>
      </div>

      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-panel p-4">
          <h3 className="text-sm font-semibold">How I read logs</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-sm">
            <li>Scope first: who, since when, which environment.</li>
            <li>Errors only, then group by status and user.</li>
            <li>Follow one ID end to end (user, trace or message).</li>
            <li>Read every field, not just the status.</li>
          </ol>
          <p className="mt-2 text-xs text-muted">Pin lines as evidence. They go into the case notes on the Resolve step.</p>
        </div>
        <div className="rounded-lg border border-line bg-panel p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">What the logs show</h3>
            <button onClick={() => setShowRead(!showRead)} className="text-xs text-accent underline">
              {showRead ? "hide" : "show my read"}
            </button>
          </div>
          {showRead ? (
            <ul className="mt-2 space-y-2 text-sm">
              {ticket.findings.map((f, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-muted">•</span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-muted">Hidden, so the search can be done live first.</p>
          )}
        </div>
      </div>
    </div>
  );
}
