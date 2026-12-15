"use client";

import { useEffect } from "react";

const STEPS = [
  [
    "Collect",
    "Junction's public docs, changelog, status-page history and public repos, plus the job posting. Everything on this page traces back to one of those, or is labelled as invented.",
  ],
  [
    "Model",
    "A mock of the API in Python: US and EU hosts, sandbox and production, Link, connections, backfill and sync, signed webhooks with the documented retry schedule, and lab orders with idempotency keys. Then a fake customer app that integrates with it.",
  ],
  [
    "Break",
    "Bugs added on purpose, mostly in the customer app, then run and logged. The log lines on this page come from those runs.",
  ],
  [
    "Work it",
    "Each case worked like a ticket: scope, logs, the system's state, the code, then a reply and a decision on escalation.",
  ],
  ["Replay", "This page: three of those cases as the first minutes of a shift."],
];

export default function About({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-black/30 p-4" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-xl border border-line bg-panel p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="How I built this"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">How I built this</h2>
          <button onClick={onClose} className="text-sm text-muted hover:text-text" aria-label="Close">
            ✕
          </button>
        </div>
        <p className="mt-3 text-[15px] leading-relaxed">
          When I want to understand a system, I collect as much as I can about it, build a small working model, then
          break it on purpose and watch what happens. I picked up the habit working with AI agents, which make the model
          fast to build and easy to question.
        </p>
        <ol className="mt-4 space-y-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                {i + 1}
              </span>
              <div className="text-sm leading-relaxed">
                <span className="font-medium">{t}.</span> {d}
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-5 rounded-md bg-panel-2 p-3 text-sm leading-relaxed">
          <div className="font-medium">Real vs invented</div>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
            <li>
              Follows the public docs: webhook signing on the raw body and the retry schedule, the connection lifecycle and
              provider.connection.error, idempotency keys on lab orders.
            </li>
            <li>
              Invented: the customer (PulseCoach), every person, ID and secret, the log format and service names, and what
              Junction&apos;s internal tools look like. I haven&apos;t seen them.
            </li>
          </ul>
        </div>
        <p className="mt-4 text-sm text-muted">
          Built with Claude Code as a pair. Source:{" "}
          <a href="https://github.com/stefenewers/functions" target="_blank" rel="noreferrer" className="text-accent underline">
            github.com/stefenewers/functions
          </a>
          . Not affiliated with Junction.
        </p>
      </div>
    </div>
  );
}
