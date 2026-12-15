"use client";

import { useMemo, useState } from "react";
import type { LogLine } from "@/data/tickets";

type Member = {
  client: string;
  userId: string;
  connectedAt: string;
  errorAt: string | null;
  errorMsgId: string | null;
  delivered: number | null;
};

function members(logs: LogLine[]): Member[] {
  const created = logs.filter((l) => l.service === "link" && l.event_type === "provider.connection.created");
  return created.map((c, i) => {
    const err = logs.find((l) => l.service === "sync-worker" && l.user_id === c.user_id && l.event_type === "provider.connection.error");
    const hook = logs.find(
      (l) => l.service === "webhook-dispatcher" && l.user_id === c.user_id && l.event_type === "provider.connection.error",
    );
    return {
      client: `pc_garmin_${String(i + 1).padStart(2, "0")}`,
      userId: c.user_id!,
      connectedAt: c.ts,
      errorAt: err?.ts ?? null,
      errorMsgId: hook?.svix_id ?? null,
      delivered: hook?.status ?? null,
    };
  });
}

const short = (ts: string) => ts.slice(5, 16).replace("T", " ") + " UTC";

export default function ConnectionCheck({ logs }: { logs: LogLine[] }) {
  const rows = useMemo(() => members(logs), [logs]);
  const [sel, setSel] = useState(rows[0]?.userId ?? "");
  const [fixed, setFixed] = useState(false);
  const m = rows.find((r) => r.userId === sel) ?? rows[0];

  const response = m && {
    providers: [
      {
        name: "Garmin",
        slug: "garmin",
        status: m.errorAt ? "error" : "connected",
        created_on: m.connectedAt,
        ...(m.errorAt
          ? {
              error_details: {
                error_type: "provider_credential_error",
                error_message: "Token refresh rejected by the provider (simulated)",
              },
            }
          : {}),
        resource_availability: { "…": "abbreviated" },
      },
    ],
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">PulseCoach admin page logic:</span>
        <button
          onClick={() => setFixed(false)}
          className={`rounded-md border px-2.5 py-1 ${!fixed ? "border-accent bg-accent-soft text-accent" : "border-line"}`}
        >
          as shipped (any provider listed = connected)
        </button>
        <button
          onClick={() => setFixed(true)}
          className={`rounded-md border px-2.5 py-1 ${fixed ? "border-accent bg-accent-soft text-accent" : "border-line"}`}
        >
          fixed (read status)
        </button>
      </div>

      <div className="overflow-x-auto rounded-md border border-line">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-panel-2 text-xs text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Member</th>
              <th className="px-3 py-2 font-medium">Junction user_id</th>
              <th className="px-3 py-2 font-medium">Junction says</th>
              <th className="px-3 py-2 font-medium">Alert sent</th>
              <th className="px-3 py-2 font-medium">Their admin page shows</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const broken = !!r.errorAt;
              const admin = fixed ? (broken ? "Reconnect needed" : "Connected") : "Connected";
              const wrong = broken && !fixed;
              return (
                <tr
                  key={r.userId}
                  onClick={() => setSel(r.userId)}
                  className={`cursor-pointer border-t border-line ${sel === r.userId ? "bg-accent-soft" : "hover:bg-panel-2"}`}
                >
                  <td className="px-3 py-1.5 font-mono">{r.client}</td>
                  <td className="px-3 py-1.5 font-mono text-muted">{r.userId.slice(0, 8)}…</td>
                  <td className="px-3 py-1.5">
                    {broken ? (
                      <span className="text-bad">error since {short(r.errorAt!)}</span>
                    ) : (
                      <span className="text-good">connected</span>
                    )}
                  </td>
                  <td className="px-3 py-1.5 font-mono text-xs">
                    {r.errorMsgId ? `${r.errorMsgId.slice(0, 14)}… → ${r.delivered}` : "—"}
                  </td>
                  <td className={`px-3 py-1.5 font-medium ${wrong ? "text-bad" : broken ? "text-warn" : ""}`}>
                    {admin}
                    {wrong && " ✗"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {m && (
        <div className="grid gap-3 [&>*]:min-w-0 lg:grid-cols-2">
          <div>
            <div className="font-mono text-[12px] text-muted">
              GET /v2/user/providers/{m.userId.slice(0, 8)}… → 200
            </div>
            <pre className="mt-1 overflow-auto rounded-md bg-code p-3 font-mono text-[12px] leading-5">
              {JSON.stringify(response, null, 2)}
            </pre>
            <p className="text-xs text-muted">Response shape abbreviated and simulated.</p>
          </div>
          <div className="space-y-2 text-sm leading-relaxed">
            <p>
              <span className="font-medium">The 200 is honest.</span> The request worked; the answer inside says{" "}
              <code className="font-mono">&quot;status&quot;: &quot;{m.errorAt ? "error" : "connected"}&quot;</code>.
              Their daily check stops at &ldquo;is Garmin in the list?&rdquo;
            </p>
            <p>
              <span className="font-medium">The alert was delivered.</span>{" "}
              {m.errorMsgId
                ? `provider.connection.error went out as ${m.errorMsgId.slice(0, 14)}… and their endpoint answered ${m.delivered}. Their handler returns early for anything that isn't a data event.`
                : "This member's connection is healthy, so no alert was sent."}
            </p>
            <p>
              <span className="font-medium">What fixes it for the member:</span> reconnecting through Link with a fresh
              token. Syncing in the Garmin app can&apos;t help, because the broken part is the link between Garmin and
              Junction.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
