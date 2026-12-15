"use client";

import { useMemo, useState } from "react";
import type { Ticket } from "@/data/tickets";
import { formatLine, lineId } from "@/lib/logquery";

export default function Resolve({
  ticket,
  pinned,
  resolved,
  onResolve,
}: {
  ticket: Ticket;
  pinned: string[];
  resolved: boolean;
  onResolve: () => void;
}) {
  const [aud, setAud] = useState<"operator" | "engineer">("operator");
  const [copied, setCopied] = useState("");
  const r = ticket.resolution;
  const reply = r.replies[aud];

  const evidence = useMemo(() => {
    const byId = new Map(ticket.logs.map((l) => [lineId(l), l]));
    return pinned.map((p) => byId.get(p)).filter(Boolean).map((l) => formatLine(l!));
  }, [pinned, ticket.logs]);

  const caseNote = [
    `Ticket: ${ticket.subject}`,
    `Facts: ${ticket.facts.map(([k, v]) => `${k}: ${v}`).join(" · ")}`,
    `Root cause: ${r.rootCause}`,
    `Whose: ${r.whose}`,
    `Escalation: ${r.escalate.decision} ${r.escalate.why}`,
    r.handoff ? `Hand-off: ${r.handoff}` : "",
    evidence.length ? `Evidence:\n${evidence.map((e) => `  ${e}`).join("\n")}` : "Evidence: (pin log lines on the Logs step)",
  ]
    .filter(Boolean)
    .join("\n");

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      setCopied("");
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-3">
        <Card title="Root cause">{r.rootCause}</Card>
        <Card title="Whose problem">{r.whose}</Card>
        <Card title={`Escalate? ${r.escalate.decision}`}>{r.escalate.why}</Card>
      </div>
      {r.handoff && (
        <div className="rounded-lg border border-warn bg-warn-soft p-3 text-sm">
          <span className="font-medium">Hand-off:</span> {r.handoff}
        </div>
      )}

      <div className="grid gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-lg border border-line bg-panel">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
            <h3 className="mr-auto text-sm font-semibold">Reply</h3>
            {(["operator", "engineer"] as const).map((a) => (
              <button
                key={a}
                onClick={() => setAud(a)}
                className={`rounded-md border px-2.5 py-1 text-xs ${
                  aud === a ? "border-accent bg-accent-soft text-accent" : "border-line"
                }`}
              >
                {a === "operator" ? "for an operator" : "for an engineer"}
              </button>
            ))}
            <button onClick={() => copy("reply", reply.text)} className="text-xs text-accent underline">
              {copied === "reply" ? "copied" : "copy"}
            </button>
          </div>
          <div className="px-4 pt-2 text-xs text-muted">To: {reply.to}</div>
          <div className="whitespace-pre-wrap px-4 pb-4 pt-2 text-sm leading-relaxed">{reply.text}</div>
        </div>

        <div className="rounded-lg border border-line bg-panel">
          <div className="flex items-center border-b border-line px-4 py-2.5">
            <h3 className="mr-auto text-sm font-semibold">Case notes</h3>
            <button onClick={() => copy("notes", caseNote)} className="text-xs text-accent underline">
              {copied === "notes" ? "copied" : "copy"}
            </button>
          </div>
          <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[12px] leading-5">
            {caseNote}
          </pre>
        </div>
      </div>

      <div className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-panel p-4">
          <h3 className="text-sm font-semibold">After the ticket</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {r.followups.map((f, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-muted">•</span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-line bg-panel p-4">
          <h3 className="text-sm font-semibold">Sources and what&apos;s invented</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {ticket.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer" className="text-accent underline">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs leading-relaxed text-muted">{ticket.mock}</p>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={onResolve}
          disabled={resolved}
          className="rounded-md bg-good px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {resolved ? "Resolved ✓" : "Mark resolved"}
        </button>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-panel p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed">{children}</p>
    </div>
  );
}
