"use client";

import { useEffect, useMemo, useState } from "react";
import { SHIFT_LABEL, TICKETS, TRIAGE, type Ticket } from "@/data/tickets";
import { clockLabel } from "@/lib/clock";
import FlowMap from "./FlowMap";
import LogExplorer from "./LogExplorer";
import CodeReader from "./CodeReader";
import Resolve from "./Resolve";
import SignatureLab from "./SignatureLab";
import ConnectionCheck from "./ConnectionCheck";
import OrderCompare from "./OrderCompare";
import About from "./About";

const STEPS = ["Ticket", "Logs", "Inspect", "Code", "Resolve"] as const;
type Step = (typeof STEPS)[number];

type CaseState = { step: Step; seen: Step[]; pinned: string[]; resolvedAt: number | null };
const fresh = (): CaseState => ({ step: "Ticket", seen: ["Ticket"], pinned: [], resolvedAt: null });

const PRIORITY_STYLE: Record<Ticket["priority"], string> = {
  urgent: "bg-bad-soft text-bad",
  high: "bg-warn-soft text-warn",
  normal: "bg-panel-2 text-muted",
};

export default function Desk() {
  const [started, setStarted] = useState(false);
  const [minutes, setMinutes] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [cases, setCases] = useState<Record<string, CaseState>>({});
  const [about, setAbout] = useState(false);

  // One simulated minute per real second; the clock keeps running through the shift.
  useEffect(() => {
    if (!started) return;
    const t = setInterval(() => setMinutes((m) => m + 1 / 4), 250);
    return () => clearInterval(t);
  }, [started]);

  const arrived = useMemo(() => TICKETS.filter((t) => t.arrivesAt <= minutes), [minutes]);
  const ticket = TICKETS.find((t) => t.id === selected) ?? null;
  const cs = ticket ? (cases[ticket.id] ?? fresh()) : null;

  const update = (id: string, f: (c: CaseState) => CaseState) =>
    setCases((all) => ({ ...all, [id]: f(all[id] ?? fresh()) }));

  const goStep = (s: Step) => {
    if (!ticket) return;
    update(ticket.id, (c) => ({ ...c, step: s, seen: c.seen.includes(s) ? c.seen : [...c.seen, s] }));
  };

  const togglePin = (lid: string) => {
    if (!ticket) return;
    update(ticket.id, (c) => ({
      ...c,
      pinned: c.pinned.includes(lid) ? c.pinned.filter((p) => p !== lid) : [...c.pinned, lid],
    }));
  };

  const reset = () => {
    setStarted(false);
    setMinutes(0);
    setSelected(null);
    setCases({});
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-panel/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <div className="min-w-0">
            <div className="text-[15px] font-semibold">A day on the support desk</div>
            <div className="text-xs text-muted">
              Unofficial simulation of a Product Engineer, Support shift at Junction · all data is fake
            </div>
          </div>
          <div className="ml-auto flex items-center gap-3">
            {started && (
              <div className="flex items-center gap-2 rounded-md border border-line bg-panel-2 px-3 py-1.5 font-mono text-sm">
                <span className="pulse-dot inline-block h-2 w-2 rounded-full bg-good" />
                {SHIFT_LABEL} · {clockLabel(minutes)} ET
              </div>
            )}
            {started && arrived.length < TICKETS.length && (
              <button
                onClick={() => setMinutes(Math.max(minutes, TICKETS[TICKETS.length - 1].arrivesAt))}
                className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-panel-2"
              >
                Skip ahead
              </button>
            )}
            {started && (
              <button onClick={reset} className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-panel-2">
                Reset
              </button>
            )}
            <button
              onClick={() => setAbout(true)}
              className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-panel-2"
            >
              How I built this
            </button>
          </div>
        </div>
      </header>

      {!started ? (
        <Intro onStart={() => setStarted(true)} onAbout={() => setAbout(true)} />
      ) : (
        <main className="mx-auto grid max-w-[1400px] gap-4 px-4 py-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <aside className="space-y-4">
            <section className="rounded-lg border border-line bg-panel">
              <div className="flex items-center justify-between border-b border-line px-3 py-2">
                <h2 className="text-sm font-semibold">Queue</h2>
                <span className="text-xs text-muted">
                  {arrived.length} of {TICKETS.length} in
                </span>
              </div>
              <ul>
                {arrived.length === 0 && (
                  <li className="px-3 py-6 text-center text-sm text-muted">Waiting for the first ticket…</li>
                )}
                {[...arrived].reverse().map((t) => {
                  const c = cases[t.id];
                  const waited = Math.max(0, Math.floor((c?.resolvedAt ?? minutes) - t.arrivesAt));
                  return (
                    <li key={t.id} className="arrive border-b border-line last:border-0">
                      <button
                        onClick={() => setSelected(t.id)}
                        className={`w-full px-3 py-2.5 text-left hover:bg-panel-2 ${selected === t.id ? "bg-accent-soft" : ""}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${PRIORITY_STYLE[t.priority]}`}>
                            {t.priority}
                          </span>
                          <span className="text-xs text-muted">{clockLabel(t.arrivesAt)}</span>
                          {c?.resolvedAt != null ? (
                            <span className="ml-auto text-[11px] font-medium text-good">resolved · {waited}m</span>
                          ) : (
                            <span className="ml-auto text-[11px] text-muted">open {waited}m</span>
                          )}
                        </div>
                        <div className="mt-1 text-sm font-medium leading-snug">{t.short}</div>
                        <div className="text-xs text-muted">
                          {t.from} · {t.channel}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {arrived.length === TICKETS.length && (
              <section className="arrive rounded-lg border border-line bg-panel p-3">
                <h2 className="text-sm font-semibold">My triage order</h2>
                <ol className="mt-2 space-y-2 text-sm">
                  {TRIAGE.why.map((w, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="font-mono text-xs text-muted">{i + 1}.</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </aside>

          <section className="min-w-0">
            {!ticket || !cs ? (
              <div className="rounded-lg border border-dashed border-line bg-panel p-10 text-center text-sm text-muted">
                {arrived.length ? "Pick a ticket from the queue." : "The shift has started. Tickets arrive on the clock."}
              </div>
            ) : (
              <Workspace
                key={ticket.id}
                ticket={ticket}
                cs={cs}
                goStep={goStep}
                togglePin={togglePin}
                resolve={() => update(ticket.id, (c) => ({ ...c, resolvedAt: c.resolvedAt ?? minutes }))}
              />
            )}
          </section>
        </main>
      )}

      <footer className="mx-auto max-w-[1400px] px-4 pb-8 pt-2 text-xs text-muted">
        Not affiliated with or endorsed by Junction. Customers, people, IDs and logs are invented. Platform behaviour
        follows Junction&apos;s public docs (linked on each ticket); log formats and internal views are my own guesses.
      </footer>

      {about && <About onClose={() => setAbout(false)} />}
    </div>
  );
}

function Intro({ onStart, onAbout }: { onStart: () => void; onAbout: () => void }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-2xl font-semibold leading-tight">What a morning on Junction&apos;s support desk might look like</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        I built this to understand the job before I interview for it. Three tickets arrive during the first minutes of a
        shift. Each one goes through the same steps: read the ticket, search the logs, inspect the system, read the
        customer&apos;s code, then decide what to say and to whom.
      </p>
      <ul className="mt-6 grid gap-3 [&>*]:min-w-0 sm:grid-cols-3">
        {TICKETS.map((t) => (
          <li key={t.id} className="rounded-lg border border-line bg-panel p-3">
            <div className="text-sm font-medium">{t.short}</div>
            <div className="mt-1 text-xs text-muted">{t.toolTitle.split(":")[0]}</div>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button onClick={onStart} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90">
          Start the shift
        </button>
        <button onClick={onAbout} className="rounded-md border border-line px-4 py-2 text-sm hover:bg-panel">
          How I built this
        </button>
      </div>
      <p className="mt-6 text-xs text-muted">
        The clock runs at one simulated minute per second. Everything is fake: the customer, the people, the IDs, the logs.
      </p>
    </main>
  );
}

function Workspace({
  ticket,
  cs,
  goStep,
  togglePin,
  resolve,
}: {
  ticket: Ticket;
  cs: CaseState;
  goStep: (s: Step) => void;
  togglePin: (id: string) => void;
  resolve: () => void;
}) {
  const idx = STEPS.indexOf(cs.step);
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line bg-panel">
        <div className="border-b border-line px-4 py-3">
          <div className="text-xs text-muted">
            {ticket.from} · {ticket.role}
          </div>
          <h2 className="text-lg font-semibold leading-snug">{ticket.subject}</h2>
        </div>
        <nav className="flex overflow-x-auto px-2">
          {STEPS.map((s, i) => (
            <button
              key={s}
              onClick={() => goStep(s)}
              className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm ${
                cs.step === s ? "border-accent font-medium text-text" : "border-transparent text-muted hover:text-text"
              }`}
            >
              <span
                className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${
                  cs.seen.includes(s) ? "bg-accent text-white" : "bg-panel-2 text-muted"
                }`}
              >
                {i + 1}
              </span>
              {stepLabel(s, ticket)}
            </button>
          ))}
        </nav>
      </div>

      <FlowMap flow={ticket.flow} hops={ticket.hops} note={ticket.hopNote} />

      {cs.step === "Ticket" && <TicketView ticket={ticket} />}
      {cs.step === "Logs" && (
        <LogExplorer ticket={ticket} pinned={cs.pinned} togglePin={togglePin} />
      )}
      {cs.step === "Inspect" && (
        <div className="rounded-lg border border-line bg-panel p-4">
          <h3 className="text-sm font-semibold">{ticket.toolTitle}</h3>
          <div className="mt-3">
            {ticket.tool === "signature" && <SignatureLab />}
            {ticket.tool === "connections" && <ConnectionCheck logs={ticket.logs} />}
            {ticket.tool === "orders" && <OrderCompare logs={ticket.logs} />}
          </div>
        </div>
      )}
      {cs.step === "Code" && <CodeReader code={ticket.code} />}
      {cs.step === "Resolve" && (
        <Resolve ticket={ticket} pinned={cs.pinned} resolved={cs.resolvedAt != null} onResolve={resolve} />
      )}

      <div className="flex justify-between">
        <button
          disabled={idx === 0}
          onClick={() => goStep(STEPS[idx - 1])}
          className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-panel disabled:opacity-40"
        >
          ← Back
        </button>
        {idx < STEPS.length - 1 && (
          <button
            onClick={() => goStep(STEPS[idx + 1])}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
          >
            Next: {stepLabel(STEPS[idx + 1], ticket)} →
          </button>
        )}
      </div>
    </div>
  );
}

function stepLabel(s: Step, t: Ticket): string {
  return s === "Inspect" ? t.toolTitle.split(":")[0] : s;
}

function TicketView({ ticket }: { ticket: Ticket }) {
  return (
    <div className="grid gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="rounded-lg border border-line bg-panel p-4">
        <div className="text-xs text-muted">{ticket.channel}</div>
        <div className="mt-2 space-y-3 text-[15px] leading-relaxed">
          {ticket.body.map((p, i) => (
            <p key={i}>{renderInline(p)}</p>
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-panel p-4">
          <h3 className="text-sm font-semibold">Facts so far</h3>
          <dl className="mt-2 space-y-1.5 text-sm">
            {ticket.facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[110px_minmax(0,1fr)] gap-2">
                <dt className="text-muted">{k}</dt>
                <dd className="break-words font-mono text-[12.5px]">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="rounded-lg border border-line bg-panel p-4">
          <h3 className="text-sm font-semibold">Before I dig in</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {ticket.ask.map((a, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-muted">•</span>
                <span>{a}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 rounded-md bg-panel-2 p-2.5 text-xs leading-relaxed text-muted">
            <span className="font-medium text-text">Status page first.</span> {ticket.statusPage}
          </div>
        </div>
      </div>
    </div>
  );
}

export function renderInline(s: string) {
  return s.split(/(`[^`]+`)/g).map((part, i) =>
    part.startsWith("`") ? (
      <code key={i} className="rounded bg-panel-2 px-1 py-0.5 font-mono text-[0.9em]">
        {part.slice(1, -1)}
      </code>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}
