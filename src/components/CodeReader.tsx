"use client";

import { useState } from "react";
import type { Ticket } from "@/data/tickets";

export default function CodeReader({ code }: { code: Ticket["code"] }) {
  const [active, setActive] = useState<number | null>(null);
  const [showBug, setShowBug] = useState(false);
  const [showFix, setShowFix] = useState(false);
  const [readStep, setReadStep] = useState(0);
  const note = code.notes.find((n) => n.line === active);

  return (
    <div className="grid gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 rounded-lg border border-line bg-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <div>
            <div className="font-mono text-[13px]">{code.file}</div>
            <div className="text-xs text-muted">{code.intro}</div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowBug(!showBug)}
              className={`rounded-md border px-2.5 py-1 text-xs ${showBug ? "border-bad bg-bad-soft text-bad" : "border-line"}`}
            >
              {showBug ? "hide problem lines" : "show problem lines"}
            </button>
            <button
              onClick={() => setShowFix(!showFix)}
              className={`rounded-md border px-2.5 py-1 text-xs ${showFix ? "border-good bg-good-soft text-good" : "border-line"}`}
            >
              {showFix ? "hide fix" : "show fix"}
            </button>
          </div>
        </div>
        <pre className="overflow-x-auto py-2 font-mono text-[12.5px] leading-6">
          {code.lines.map((ln, i) => {
            const n = i + 1;
            const hasNote = code.notes.some((x) => x.line === n);
            const bug = showBug && code.bug.includes(n);
            return (
              <div
                key={n}
                onClick={() => hasNote && setActive(active === n ? null : n)}
                className={`flex px-2 ${hasNote ? "cursor-pointer hover:bg-panel-2" : ""} ${
                  active === n ? "bg-accent-soft" : bug ? "bg-bad-soft" : ""
                }`}
              >
                <span className="w-8 shrink-0 select-none pr-3 text-right text-muted">{n}</span>
                <span className="w-3 shrink-0 text-accent">{hasNote ? "•" : ""}</span>
                <span className="whitespace-pre">{ln || " "}</span>
              </div>
            );
          })}
        </pre>
        {showFix && (
          <div className="border-t border-line">
            <div className="px-4 pt-2.5 text-xs font-medium text-good">The fix</div>
            <pre className="overflow-x-auto px-4 pb-3 pt-1 font-mono text-[12.5px] leading-6">{code.fix.join("\n")}</pre>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-panel p-4">
          <h3 className="text-sm font-semibold">Line note</h3>
          <p className="mt-2 text-sm leading-relaxed">
            {note ? (
              <>
                <span className="font-mono text-xs text-muted">line {note.line}</span> {note.text}
              </>
            ) : (
              <span className="text-muted">Click a line marked • for what I&apos;d say about it.</span>
            )}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-panel p-4">
          <h3 className="text-sm font-semibold">Reading it out loud</h3>
          <ol className="mt-2 space-y-2 text-sm leading-relaxed">
            {code.read.slice(0, readStep).map((r, i) => (
              <li key={i} className="arrive flex gap-2">
                <span className="font-mono text-xs text-muted">{i + 1}.</span>
                <span>{r}</span>
              </li>
            ))}
          </ol>
          {readStep < code.read.length ? (
            <button onClick={() => setReadStep(readStep + 1)} className="mt-2 text-sm text-accent underline">
              {readStep === 0 ? "start" : "next step"}
            </button>
          ) : (
            <button onClick={() => setReadStep(0)} className="mt-2 text-sm text-muted underline">
              reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
