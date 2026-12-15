"use client";

import { useState } from "react";
import type { LogLine } from "@/data/tickets";

// Simulated request details. The idempotency key values are invented; the header name
// and "same key returns the first response" follow Junction's idempotency docs.
const KEYS = ["9b2f6c1e-4d7a-4f3b-8e21-5a0c7d91e4b6", "e47a0d58-1c93-4b6e-a2f4-0d8b36c7f512"];
const BODY_HASH = "sha256:3f9c…a1e0 (identical)";

export default function OrderCompare({ logs }: { logs: LogLine[] }) {
  const [replay, setReplay] = useState(false);
  const [a, b] = logs;
  if (!a || !b) return null;
  const orderOf = (l: LogLine) => /order (\w+)/.exec(l.msg)?.[1] ?? "?";

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-md border border-line">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-panel-2 text-xs text-muted">
            <tr>
              <th className="px-3 py-2 font-medium" />
              <th className="px-3 py-2 font-medium">Attempt 1</th>
              <th className="px-3 py-2 font-medium">Attempt 2 (their retry)</th>
            </tr>
          </thead>
          <tbody className="font-mono text-[12.5px]">
            <Row k="Sent (UTC)" a={a.ts.slice(11, 19)} b={b.ts.slice(11, 19)} />
            <Row k="Trace" a={a.trace_id!.slice(0, 12) + "…"} b={b.trace_id!.slice(0, 12) + "…"} />
            <Row k="Junction latency" a={`${a.latency_ms} ms`} b={`${b.latency_ms} ms`} hl="a" />
            <Row k="X-Idempotency-Key" a={KEYS[0].slice(0, 13) + "…"} b={KEYS[1].slice(0, 13) + "…"} hl="both" />
            <Row k="Body" a={BODY_HASH} b={BODY_HASH} />
            <Row k="Result" a={`200 · order ${orderOf(a)}`} b={`200 · order ${orderOf(b)}`} hl="b" />
          </tbody>
        </table>
      </div>

      <div className="rounded-md border border-line p-3">
        <h4 className="text-sm font-semibold">Timeline</h4>
        <ol className="mt-2 space-y-1 font-mono text-[12.5px]">
          <li>15:00:00.000 · PulseCoach sends attempt 1 (key 9b2f…)</li>
          <li>15:00:00.080 · Junction creates {orderOf(a)}, returns 200</li>
          <li className="text-warn">15:00:00 → 15:00:10 · response doesn&apos;t reach their client (their network path)</li>
          <li>15:00:10 · their 10 s timeout fires</li>
          <li className="text-bad">15:00:11 · attempt 2 with a NEW key (e47a…) → Junction creates {orderOf(b)}</li>
        </ol>
      </div>

      <div className="rounded-md border border-line p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold">What if the retry had reused the key?</h4>
          <button
            onClick={() => setReplay(!replay)}
            className="rounded-md bg-accent px-3 py-1 text-sm font-medium text-white hover:opacity-90"
          >
            {replay ? "Reset" : "Replay attempt 2 with key 9b2f…"}
          </button>
        </div>
        {replay ? (
          <div className="mt-2 rounded-md bg-good-soft p-3 font-mono text-[12.5px]">
            POST /v3/order · X-Idempotency-Key: 9b2f… → 200 · order {orderOf(a)} (the original response, returned again)
            <div className="mt-1 font-sans text-sm">One order. The patient never sees a duplicate.</div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">
            Same key, same body: Junction returns the stored first response instead of creating a new order.
          </p>
        )}
      </div>

      <div className="rounded-md bg-warn-soft p-3 text-sm leading-relaxed">
        <span className="font-medium">Patient first.</span> Before anything else on this ticket: get {orderOf(b)}{" "}
        cancelled so Alice can&apos;t use it, and find out who confirms billing. Then fix the code.
      </div>
    </div>
  );
}

function Row({ k, a, b, hl }: { k: string; a: string; b: string; hl?: "a" | "b" | "both" }) {
  const on = (s: "a" | "b") => hl === s || hl === "both";
  return (
    <tr className="border-t border-line">
      <td className="px-3 py-1.5 font-sans text-xs text-muted">{k}</td>
      <td className={`px-3 py-1.5 ${on("a") ? "bg-warn-soft" : ""}`}>{a}</td>
      <td className={`px-3 py-1.5 ${on("b") ? "bg-bad-soft" : ""}`}>{b}</td>
    </tr>
  );
}
