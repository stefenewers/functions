// Svix-style webhook signing, as Junction's webhook docs describe it:
// signed content = `${svix-id}.${svix-timestamp}.${raw body}`, HMAC-SHA256 with the
// base64 key after the `whsec_` prefix, sent as `v1,<base64 signature>`.
// The secret used on this page is fake.

export const DEMO_SECRET = "whsec_ZmFrZS1zZWNyZXQtZm9yLXRoZS1kZW1vLW9ubHk=";

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64(buf: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s);
}

export async function sign(secret: string, id: string, timestamp: string, body: string): Promise<string> {
  const keyBytes = b64ToBytes(secret.replace(/^whsec_/, ""));
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${body}`));
  return `v1,${bytesToB64(sig)}`;
}

// Python's json.dumps with default settings: ", " and ": " separators, ensure_ascii=True,
// dict insertion order kept. Enough for the demo payload (no floats).
export function pyDumps(v: unknown): string {
  if (v === null) return "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") {
    return JSON.stringify(v).replace(/[\u007f-￿]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  }
  if (Array.isArray(v)) return "[" + v.map(pyDumps).join(", ") + "]";
  const obj = v as Record<string, unknown>;
  return "{" + Object.keys(obj).map((k) => `${pyDumps(k)}: ${pyDumps(obj[k])}`).join(", ") + "}";
}

export const DEMO_MESSAGE = {
  id: "msg_716bddcf6d8d18e86b92aab458",
  timestamp: "1796832000", // 2026-12-09T16:00:00Z
  body: JSON.stringify({
    event_type: "daily.data.sleep.updated",
    data: {
      id: "7e27e13f-7096-509e-91f2-6fc82da9013c",
      user_id: "0fa7a2ae-74b6-55b0-b1f8-feccaebcf1ca",
      date: "2026-12-09",
      source: { provider: "oura", type: "ring" },
      duration: 27235,
      total: 25627,
    },
    user_id: "0fa7a2ae-74b6-55b0-b1f8-feccaebcf1ca",
    client_user_id: "pc_alice",
  }),
};
