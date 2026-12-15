import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { filterLogs, parseQuery, countBy } from "../src/lib/logquery.ts";
import { sign, pyDumps, DEMO_MESSAGE, DEMO_SECRET } from "../src/lib/svix.ts";
import { clockLabel } from "../src/lib/clock.ts";

const webhooks = JSON.parse(readFileSync(new URL("../src/data/logs_webhooks.json", import.meta.url)));
const garmin = JSON.parse(readFileSync(new URL("../src/data/logs_garmin.json", import.meta.url)));

test("query parsing keeps unknown prefixes as text", () => {
  assert.deepEqual(parseQuery("status:4xx foo:bar"), [
    { field: "status", value: "4xx" },
    { field: null, value: "foo:bar" },
  ]);
});

test("status classes and exact codes filter", () => {
  assert.equal(filterLogs(webhooks, "status:400").length, 24);
  assert.equal(filterLogs(webhooks, "status:4xx").length, 24);
  assert.equal(filterLogs(webhooks, "status:204").length, 17);
});

test("following one webhook message shows its attempts in order", () => {
  const rows = filterLogs(webhooks, "svix:msg_716bddcf6d");
  assert.deepEqual(rows.map((r) => r.attempt), [1, 2, 3, 4, 5, 6]);
});

test("every 400 comes after the deploy, every 204 before it", () => {
  const deploy = "2026-12-09T16:00:00";
  for (const l of filterLogs(webhooks, "status:400")) assert.ok(l.ts >= deploy);
  for (const l of filterLogs(webhooks, "status:204")) assert.ok(l.ts < deploy);
});

test("garmin: 7 connection errors, all delivered with 204", () => {
  const errs = filterLogs(garmin, "event:provider.connection.error service:sync");
  assert.equal(errs.length, 7);
  const hooks = filterLogs(garmin, "event:provider.connection.error service:webhook");
  assert.equal(hooks.length, 7);
  assert.ok(hooks.every((h) => h.status === 204));
});

test("countBy sorts by count", () => {
  const c = countBy(garmin, "service");
  assert.equal(c[0][0], "webhook-dispatcher");
});

test("clock starts at 09:00", () => {
  assert.equal(clockLabel(0), "09:00");
  assert.equal(clockLabel(6.9), "09:06");
});

// Cross-check against Python: json.dumps output and the HMAC scheme.
const py = (code) => execFileSync("python3", ["-I", "-c", code], { encoding: "utf8" }).trim();

test("pyDumps matches Python json.dumps byte for byte", () => {
  const expected = py(`import json,sys; print(json.dumps(json.loads(${JSON.stringify(DEMO_MESSAGE.body)})))`);
  assert.equal(pyDumps(JSON.parse(DEMO_MESSAGE.body)), expected);
  assert.equal(pyDumps({ a: "café", b: [1, null, true] }), py(`import json; print(json.dumps({"a": "café", "b": [1, None, True]}))`));
});

test("signature matches a Python HMAC of id.timestamp.body", async () => {
  const expected = py(
    `import base64,hmac,hashlib; k=base64.b64decode(${JSON.stringify(DEMO_SECRET.slice(6))}); ` +
      `m=${JSON.stringify(`${DEMO_MESSAGE.id}.${DEMO_MESSAGE.timestamp}.${DEMO_MESSAGE.body}`)}.encode(); ` +
      `print("v1," + base64.b64encode(hmac.new(k, m, hashlib.sha256).digest()).decode())`,
  );
  assert.equal(await sign(DEMO_SECRET, DEMO_MESSAGE.id, DEMO_MESSAGE.timestamp, DEMO_MESSAGE.body), expected);
});

test("re-serialised body never verifies", async () => {
  const header = await sign(DEMO_SECRET, DEMO_MESSAGE.id, DEMO_MESSAGE.timestamp, DEMO_MESSAGE.body);
  const re = await sign(DEMO_SECRET, DEMO_MESSAGE.id, DEMO_MESSAGE.timestamp, pyDumps(JSON.parse(DEMO_MESSAGE.body)));
  assert.notEqual(header, re);
});

test("demo timestamp is Dec 9 16:00 UTC", () => {
  assert.equal(new Date(Number(DEMO_MESSAGE.timestamp) * 1000).toISOString(), "2026-12-09T16:00:00.000Z");
});
