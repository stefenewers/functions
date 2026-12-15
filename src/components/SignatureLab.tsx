"use client";

import { useEffect, useMemo, useState } from "react";
import { DEMO_MESSAGE, DEMO_SECRET, pyDumps, sign } from "@/lib/svix";

// Junction's documented retry schedule: immediately, then 5s, 5m, 30m, 2h, 5h, 10h, 10h.
const GAPS_S = [0, 5, 5 * 60, 30 * 60, 2 * 3600, 5 * 3600, 10 * 3600, 10 * 3600];
const FIRST = Date.UTC(2026, 11, 9, 16, 0, 0);
const SHIFT_NOW = Date.UTC(2026, 11, 10, 14, 0, 0); // 09:00 ET on the simulated shift

function firstDiff(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return a.length === b.length ? -1 : n;
}

export default function SignatureLab() {
  const [secret, setSecret] = useState(DEMO_SECRET);
  const [header, setHeader] = useState("");
  const [rawSig, setRawSig] = useState("");
  const [reSig, setReSig] = useState("");
  const [err, setErr] = useState("");

  const raw = DEMO_MESSAGE.body;
  const redumped = useMemo(() => pyDumps(JSON.parse(raw)), [raw]);
  const diffAt = firstDiff(raw, redumped);

  // What Junction sent: signed once, with the endpoint's real secret.
  useEffect(() => {
    sign(DEMO_SECRET, DEMO_MESSAGE.id, DEMO_MESSAGE.timestamp, raw).then(setHeader);
  }, [raw]);

  // What the receiver computes, with whatever secret is in the box.
  useEffect(() => {
    let live = true;
    Promise.all([
      sign(secret, DEMO_MESSAGE.id, DEMO_MESSAGE.timestamp, raw),
      sign(secret, DEMO_MESSAGE.id, DEMO_MESSAGE.timestamp, redumped),
    ])
      .then(([a, b]) => {
        if (!live) return;
        setErr("");
        setRawSig(a);
        setReSig(b);
      })
      .catch(() => live && setErr("That secret isn't valid base64 after whsec_."));
    return () => {
      live = false;
    };
  }, [secret, raw, redumped]);

  const attempts = GAPS_S.reduce<number[]>((acc, g) => [...acc, (acc.at(-1) ?? FIRST) + g * 1000], []);
  const et = (ms: number) =>
    new Date(ms).toLocaleString("en-US", {
      timeZone: "America/New_York",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed">
        The signature covers <code className="font-mono text-[0.9em]">svix-id.svix-timestamp.raw-body</code>, signed with
        HMAC-SHA256. This page runs that calculation in your browser on one of the failing messages, with a fake secret.
      </p>

      <div className="rounded-md border border-line bg-code p-3 font-mono text-[12px] leading-5">
        <div>
          <span className="text-muted">svix-id:</span> {DEMO_MESSAGE.id}
        </div>
        <div>
          <span className="text-muted">svix-timestamp:</span> {DEMO_MESSAGE.timestamp}{" "}
          <span className="text-muted">(Dec 9, 16:00:00 UTC)</span>
        </div>
        <div className="break-all">
          <span className="text-muted">svix-signature:</span> {header || "…"}
        </div>
      </div>

      <label className="block text-sm">
        <span className="text-muted">Endpoint secret the receiver uses (fake; try changing it)</span>
        <input
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          spellCheck={false}
          className="mt-1 w-full rounded-md border border-line bg-code px-3 py-2 font-mono text-[12.5px] outline-none focus:border-accent"
        />
        {err && <span className="text-xs text-bad">{err}</span>}
      </label>

      <div className="grid gap-3 [&>*]:min-w-0 lg:grid-cols-2">
        <Verify
          title="v2.14 verifies json.dumps(request.json())"
          body={redumped}
          sig={reSig}
          header={header}
          mark={diffAt}
        />
        <Verify title="Verifying the raw body (the fix)" body={raw} sig={rawSig} header={header} mark={diffAt} />
      </div>
      <p className="text-xs text-muted">
        Same data, different bytes: {raw.length} bytes as sent, {redumped.length} after json.dumps. They first differ at
        byte {diffAt} (highlighted). Change the secret and the left side still fails, because the problem isn&apos;t
        the secret.
      </p>

      <div className="rounded-md border border-line p-3">
        <h4 className="text-sm font-semibold">Deadline: when this message runs out of retries</h4>
        <ol className="mt-2 grid gap-1 [&>*]:min-w-0 font-mono text-[12px] sm:grid-cols-2">
          {attempts.map((t, i) => {
            const done = t <= SHIFT_NOW;
            return (
              <li key={i} className={done ? "text-muted" : "text-text"}>
                attempt {i + 1}/8 · {et(t)} ET · {done ? "got 400" : "pending"}
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-sm">
          After attempt 8 ({et(attempts[7])} ET) the message is marked exhausted. It can still be recovered from the
          dashboard once the handler is fixed, so the reply says &ldquo;fix, then Recover&rdquo;, not &ldquo;turn off
          verification&rdquo;.
        </p>
      </div>
    </div>
  );
}

function Verify({ title, body, sig, header, mark }: { title: string; body: string; sig: string; header: string; mark: number }) {
  const ok = !!sig && sig === header;
  return (
    <div className={`rounded-md border p-3 ${ok ? "border-good bg-good-soft" : "border-bad bg-bad-soft"}`}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{title}</h4>
        <span className={`rounded px-2 py-0.5 text-xs font-semibold text-white ${ok ? "bg-good" : "bg-bad"}`}>
          {ok ? "match · 204" : "no match · 400"}
        </span>
      </div>
      <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded bg-panel p-2 font-mono text-[11.5px] leading-5">
        {mark >= 0 ? (
          <>
            {body.slice(0, mark)}
            <mark className="bg-warn-soft text-warn">{body.slice(mark, mark + 1) === " " ? "␠" : body.slice(mark, mark + 1)}</mark>
            {body.slice(mark + 1)}
          </>
        ) : (
          body
        )}
      </pre>
      <div className="mt-2 break-all font-mono text-[11px] text-muted">computed: {sig || "…"}</div>
    </div>
  );
}
