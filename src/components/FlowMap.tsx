import type { Flow, HopId } from "@/data/tickets";

const DATA: { id: HopId; label: string; sub: string }[] = [
  { id: "link", label: "Link", sub: "one-time token" },
  { id: "connection", label: "Connection", sub: "connected / error" },
  { id: "sync", label: "Backfill + sync", sub: "history, then new data" },
  { id: "normalize", label: "Normalize", sub: "sources, UTC + offset" },
  { id: "api", label: "API", sub: "summary / timeseries" },
  { id: "webhooks", label: "Webhooks", sub: "signed, retried" },
  { id: "customer", label: "Customer app", sub: "verify, store, dedupe" },
];

export default function FlowMap({ flow, hops, note }: { flow: Flow; hops: HopId[]; note: string }) {
  const lab = flow === "lab";
  const chain = lab
    ? [
        { id: "customer" as HopId, label: "Customer app", sub: "creates the order" },
        { id: "lab" as HopId, label: "Order API", sub: "POST /v3/order + key" },
        { id: "api" as HopId, label: "Lab partner", sub: "requisition, collection" },
        { id: "webhooks" as HopId, label: "Status updates", sub: "namespaced statuses" },
      ]
    : DATA;
  return (
    <div className="rounded-lg border border-line bg-panel p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Where it broke</h3>
        <span className="text-xs text-muted">{lab ? "lab order flow" : "device data flow"}</span>
      </div>
      <ol className="mt-3 flex flex-wrap items-stretch gap-1.5">
        {chain.map((h, i) => {
          const on = hops.includes(h.id);
          return (
            <li key={h.label} className="flex items-center gap-1.5">
              <div
                className={`rounded-md border px-2.5 py-1.5 ${
                  on ? "border-bad bg-bad-soft" : "border-line bg-panel-2"
                }`}
              >
                <div className={`text-[13px] font-medium ${on ? "text-bad" : ""}`}>{h.label}</div>
                <div className="text-[11px] text-muted">{h.sub}</div>
              </div>
              {i < chain.length - 1 && <span className="text-muted">→</span>}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-sm leading-relaxed">{note}</p>
    </div>
  );
}
