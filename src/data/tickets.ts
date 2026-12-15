import webhookLogs from "./logs_webhooks.json";
import garminLogs from "./logs_garmin.json";
import labLogs from "./logs_lab.json";

export type LogLine = {
  ts: string;
  level: string;
  service: string;
  trace_id: string | null;
  env: string;
  region: string;
  method: string | null;
  path: string | null;
  status: number | null;
  latency_ms: number | null;
  user_id: string | null;
  provider: string | null;
  event_type: string | null;
  svix_id: string | null;
  attempt: number | null;
  msg: string;
};

export type HopId =
  | "link"
  | "connection"
  | "sync"
  | "normalize"
  | "api"
  | "webhooks"
  | "customer"
  | "lab";

export type Flow = "device" | "lab";

export type ToolKind = "signature" | "connections" | "orders";

export type Ticket = {
  id: string;
  short: string;
  arrivesAt: number; // minutes after 09:00 ET on the simulated shift
  priority: "urgent" | "high" | "normal";
  from: string;
  role: string;
  channel: string;
  subject: string;
  body: string[];
  facts: [string, string][];
  ask: string[];
  statusPage: string;
  flow: Flow;
  hops: HopId[];
  hopNote: string;
  logs: LogLine[];
  queries: { label: string; q: string }[];
  findings: string[];
  tool: ToolKind;
  toolTitle: string;
  code: {
    file: string;
    intro: string;
    lines: string[];
    bug: number[]; // 1-based line numbers
    notes: { line: number; text: string }[];
    read: string[]; // the out-loud reading, step by step
    fix: string[];
  };
  resolution: {
    rootCause: string;
    whose: string;
    escalate: { decision: string; why: string };
    handoff?: string;
    replies: { operator: { to: string; text: string }; engineer: { to: string; text: string } };
    followups: string[];
  };
  sources: { label: string; url: string }[];
  mock: string;
};

const L = (x: unknown) => x as LogLine[];

export const SHIFT_LABEL = "Thu Dec 10 2026";
export const SHIFT_START_UTC_HOUR = 14; // 09:00 ET

export const TRIAGE = {
  order: ["lab", "webhooks", "garmin"],
  why: [
    "Lab duplicate first, even though it arrived last: one real patient may go to a lab on a duplicate order today. Containing it (cancel the duplicate) takes minutes.",
    "Webhooks second: every member's data is blocked, but Junction is still retrying, so nothing is lost yet. The first messages run out of retries at about 14:35 ET, which sets the deadline.",
    "Garmin third: seven members have been quiet since Dec 4–5. It needs a careful answer, but another hour doesn't change the outcome for them.",
  ],
};

export const TICKETS: Ticket[] = [
  {
    id: "webhooks",
    short: "Every webhook rejected since our deploy",
    arrivesAt: 1,
    priority: "urgent",
    from: "Jonas Becker",
    role: "Platform engineer, PulseCoach",
    channel: "Shared Slack channel",
    subject: "Every webhook rejected since our deploy, we rotated the secret",
    body: [
      "Hey folks. Since our release v2.14 went out on Dec 9 at 16:00 UTC, our webhook endpoint returns 400 for every Junction event. Our handler logs `invalid signature: No matching signature found` on each one.",
      "Our best guess is the signing secret rotation. We rotated the endpoint secret in your dashboard on Dec 7 and v2.14 is the release that put the new secret in our config. We've checked the value character by character and redeployed once. Same result.",
      "v2.14 also refactored the webhook handler to add structured logging, but nothing that should touch signatures.",
      "Example: msg_716bddcf6d8d18e86b92aab458 (daily.data.sleep.updated for pc_alice), first try 16:00:00 UTC.",
      "Can you re-issue the secret, or turn off verification for a bit? We're losing a day of member data.",
    ],
    facts: [
      ["Customer", "PulseCoach (fake)"],
      ["Environment", "production · US"],
      ["Endpoint", "https://api.pulsecoach.example/webhooks/junction"],
      ["Started", "Dec 9, 16:00 UTC (their deploy)"],
      ["Example message", "msg_716bddcf6d8d18e86b92aab458"],
    ],
    ask: [
      "Already have: environment, endpoint, a message ID, the start time. Enough to start without going back to them.",
      "Would ask: the exact handler code that changed in v2.14 (the diff of the webhook route).",
      "Would not do: turn verification off. That removes the only proof a request came from Junction.",
    ],
    statusPage:
      "Simulated check: no incident on Event Delivery (Webhooks & ETL) between Dec 9 and now. Other customers' webhooks are delivering.",
    flow: "device",
    hops: ["webhooks", "customer"],
    hopNote:
      "Junction sent every message and retried on schedule. The break is the last hop: the customer's receiver refuses to accept a correctly signed message.",
    logs: L(webhookLogs),
    queries: [
      { label: "Only errors", q: "status:400" },
      { label: "Follow one message", q: "svix:msg_716bddcf6d" },
      { label: "Search 'rotat'", q: "rotat" },
      { label: "Successful deliveries", q: "status:204" },
    ],
    findings: [
      "Every delivery got a 204 until the deploy. From 16:00:00 UTC on Dec 9, every delivery got a 400, answered in about 1 ms.",
      "One message (msg_716bddcf6d…) shows the documented retry schedule: now, +5s, +5m, +30m, +2h, +5h. This export stops at attempt 6; attempts 7 and 8 come 10 hours apart, which sets today's deadline (next step).",
      "Nothing in the logs about the rotation. The 400s line up with the deploy, which changed both the secret and the handler, so the logs alone can't say which one broke it. The signature test can.",
    ],
    tool: "signature",
    toolTitle: "Signature test: verify one message the way Svix signs it",
    code: {
      file: "pulsecoach/webhooks.py (v2.14, customer code)",
      intro: "The handler after their structured-logging refactor. Read it the way I'd read it on a call.",
      lines: [
        "from svix.webhooks import Webhook, WebhookVerificationError",
        "",
        '@app.post("/webhooks/junction")',
        "async def junction_webhook(request: Request):",
        "    payload = await request.json()",
        '    log.info("webhook received", extra={"event_type": payload.get("event_type")})',
        "",
        "    body = json.dumps(payload)  # v2.14: reuse the parsed payload",
        "    try:",
        "        wh = Webhook(settings.JUNCTION_WEBHOOK_SECRET)",
        "        event = wh.verify(body, dict(request.headers))",
        "    except WebhookVerificationError as e:",
        '        log.warning("invalid signature: %s", e)',
        "        return Response(status_code=400)",
        "",
        "    await store_raw_event(event)",
        "    return Response(status_code=204)",
      ],
      bug: [5, 8, 11],
      notes: [
        { line: 5, text: "Parses the JSON first. After this, the original bytes are no longer what we're holding." },
        { line: 8, text: "Turns the parsed dict back into a string. Python's json.dumps adds spaces after ':' and ',' and escapes non-ASCII, so these are different bytes from what Junction sent." },
        { line: 11, text: "Verifies the signature against those new bytes. The signature was made over the original bytes, so this fails with any secret, old or new." },
        { line: 14, text: "A 400 tells Junction 'no', so Junction retries on the documented schedule. That's what the logs show." },
        { line: 16, text: "Stores and returns 204 fast. That part is the right pattern: verify, store, 2xx, process later." },
      ],
      read: [
        "Inputs and output: a POST from Junction in, a 204 or 400 out.",
        "One sentence: it parses the body, logs the event type, checks the signature, stores the event.",
        "Trace one value: the raw body arrives as compact JSON, gets parsed on line 5, then rebuilt with spaces on line 8. The bytes that reach verify() are not the bytes that were signed.",
        "Trouble: line 8. Re-serialising never produces the same bytes reliably, so no secret can pass.",
        "How I'd confirm without their prod: take one captured request, verify the raw body (passes), verify json.dumps of it (fails). The signature test on this page does exactly that.",
        "Fix: verify await request.body() first, parse after.",
      ],
      fix: [
        "    raw = await request.body()          # the exact bytes Junction signed",
        "    try:",
        "        event = Webhook(settings.JUNCTION_WEBHOOK_SECRET).verify(raw, dict(request.headers))",
        "    except WebhookVerificationError as e:",
        '        log.warning("invalid signature: %s", e)',
        "        return Response(status_code=400)",
        '    log.info("webhook received", extra={"event_type": event.get("event_type")})',
      ],
    },
    resolution: {
      rootCause:
        "v2.14 verifies the signature against json.dumps(request.json()) instead of the raw request body. The signature covers the exact bytes Junction sent, so re-serialised JSON can never match. The secret rotation is a coincidence: it shipped in the same release.",
      whose: "Customer code. Junction signed and retried exactly as documented.",
      escalate: {
        decision: "No engineering escalation.",
        why: "Platform behaviour matches the docs and I reproduced the failure outside their system. The deadline is theirs: the first messages run out of retries around 14:35 ET today, but they can still be recovered after that.",
      },
      replies: {
        engineer: {
          to: "Jonas (engineer)",
          text: `Hi Jonas, thanks for the message IDs, they made this quick.

Short version: the secret and the endpoint are fine. Since v2.14 the handler verifies a different string than the one we signed.

What we see: every delivery since 16:00:00 UTC on Dec 9 got a 400 from your endpoint in about 1 ms. Everything before your deploy got a 204.

Why: the signature covers the exact raw request body. In v2.14 the handler calls json.dumps(await request.json()) and verifies that. Re-serialising changes the bytes (spaces, escaping), so no secret can match. I reproduced it with one of your messages: the raw body verifies, the re-serialised body fails.

Fix: verify await request.body() before parsing, and log after verifying. Please keep verification on in the meantime.

Your data: nothing is lost. Each message is retried 8 times over roughly 27 hours, and the earliest ones run out around 19:35 UTC today. Once the fix is live, use Recover in the dashboard's Webhooks section for everything since 16:00 UTC on Dec 9 and it will be sent again.

I'll keep this open until you've confirmed the recovered events landed.`,
        },
        operator: {
          to: "PulseCoach product lead (non-technical)",
          text: `Hi, quick summary of the webhook issue.

Members' new data stopped reaching your app at 4 pm UTC yesterday. The cause is a change in your app's last release, not a problem on Junction's side, and your engineers have a small fix.

Nothing is lost. Junction has kept every update and is still retrying. Once the fix is live, we can resend everything from the last day in one step.

I'm working with Jonas and will confirm once members' data is back.`,
        },
      },
      followups: [
        "Doc check: does the webhook debugging page say, near the top, 'a 400 with no matching signature right after a deploy usually means you're not verifying the raw body'? If not, suggest it.",
        "Tool idea: a saved log query, 'all non-2xx deliveries for an endpoint since X, grouped by message', so the next one takes 30 seconds.",
      ],
    },
    sources: [
      { label: "Webhooks: retry policy", url: "https://docs.junction.com/webhooks/retry-policy" },
      { label: "Webhooks: debugging", url: "https://docs.junction.com/webhooks/debugging" },
      { label: "Webhooks: introduction (Svix signing)", url: "https://docs.junction.com/webhooks/introduction" },
    ],
    mock: "PulseCoach, Jonas, every ID, the log format and service names, and the handler code are invented. The retry schedule, the 15-second rule and raw-body signing follow Junction's public docs. The signing secret in the test is fake.",
  },
  {
    id: "garmin",
    short: "Garmin data stopped for a group of members",
    arrivesAt: 3,
    priority: "high",
    from: "Tomás Reyes",
    role: "Operations lead, PulseCoach",
    channel: "Email",
    subject: "Garmin data stopped for about 40 users",
    body: [
      "Hi team. Our coaches noticed a lot of Garmin members have had no new data since Dec 4–5. Rough count across the member base is around 40.",
      "In our Chicago pilot group, 7 of 10 went quiet (pc_garmin_01 to 07). 08, 09 and 10 are fine.",
      "The strange thing: our admin page shows all 10 as Connected. We have a daily job that checks every member's connections with your API, and it ran without errors. Our engineers say every webhook you sent us got a 204.",
      "We asked two members to open the Garmin Connect app and sync. No change. Your status page says nothing about Garmin.",
      "Is Garmin's integration broken? Can you re-sync these members?",
    ],
    facts: [
      ["Customer", "PulseCoach (fake)"],
      ["Environment", "production · US"],
      ["Provider", "Garmin (cloud provider, connected through Link)"],
      ["Scope", "7 of 10 in the pilot group; about 40 overall (their estimate)"],
      ["Since", "Dec 4–5"],
    ],
    ask: [
      "Already have: environment, provider, user IDs for affected and healthy members, a time window. Enough to start.",
      "Would ask later, for the other ~33: a list of user IDs, so I can check each one rather than assume.",
      "Note: 'everything returns 200 and 204' doesn't mean everything is fine. A 200 tells you the request worked, not what the answer says.",
    ],
    statusPage: "Simulated check: no Garmin or sync incident in the window. Matches what Tomás saw.",
    flow: "device",
    hops: ["connection", "customer"],
    hopNote:
      "The break is at the connection: Garmin stopped accepting the stored credentials. Junction told the customer, but the customer's app (the last hop) dropped the message, so nobody was asked to reconnect.",
    logs: L(garminLogs),
    queries: [
      { label: "One quiet member", q: "user:a47f4fc0" },
      { label: "Warnings only", q: "level:warning" },
      { label: "Connection errors", q: "event:provider.connection.error" },
      { label: "Their daily check", q: "providers" },
    ],
    findings: [
      "344 lines. Narrowing to one quiet member shows the story: connected Dec 1, data flowing, then on Dec 4 at 04:20 the token refresh got a 401 and the connection was marked error (provider_credential_error).",
      "Junction sent provider.connection.error for each of the 7, and PulseCoach answered 204 every time. So they received it.",
      "Their daily check (GET /v2/user/providers/…) ran at 19:53 on Dec 5 and Dec 6 and got 200s. The 200 is correct: the response lists Garmin with status error. The check reads the list but not the status.",
      "The 3 healthy members have no errors. One provider, 7 errors in about 36 hours, no status-page incident.",
    ],
    tool: "connections",
    toolTitle: "Connection check: what Junction says vs what PulseCoach shows",
    code: {
      file: "pulsecoach/connections.py (customer code)",
      intro: "Two small functions. Each looks reasonable on its own; together they hide the problem.",
      lines: [
        'HANDLED_PREFIXES = ("daily.data.", "historical.data.")',
        "",
        "async def handle_event(event: dict) -> None:",
        '    if not event["event_type"].startswith(HANDLED_PREFIXES):',
        "        return  # not data, nothing to store",
        "    await ingest(event)",
        "",
        "",
        "def reconcile_connections(member) -> None:",
        '    resp = junction.get(f"/v2/user/providers/{member.junction_user_id}")',
        "    resp.raise_for_status()",
        '    providers = resp.json()["providers"]',
        '    member.connected = [p["slug"] for p in providers]',
        "    db.save(member)",
      ],
      bug: [4, 5, 13],
      notes: [
        { line: 4, text: "Only data events get through. provider.connection.error starts with 'provider.', so it's dropped here." },
        { line: 5, text: "Returns normally, so the endpoint still answers 204. That's why Junction's log says 'ok' and their engineers say every webhook got a 204." },
        { line: 11, text: "raise_for_status() only fails on 4xx/5xx. A 200 that says 'error' inside passes." },
        { line: 13, text: "Every provider in the list counts as connected. The list includes broken connections, with status: \"error\". This is why the admin page says Connected." },
      ],
      read: [
        "Inputs and output: a webhook event in, data stored or ignored. And a member in, their connected providers saved.",
        "One sentence: ingest data events, and once a day, record which providers a member has.",
        "Trace one value: pc_garmin_01's Garmin entry comes back with status error. Line 13 keeps only the slug, 'garmin', so it's saved as connected.",
        "Trouble: line 4 drops the alert, and line 13 ignores the status field. Two chances to notice, both missed.",
        "How I'd confirm: call Get User Connections for one quiet member and read the status. Then grep their logs for provider.connection.error.",
        "Fix: handle provider.connection.error by flagging the member and prompting a reconnect, and filter on p['status'] == 'connected'.",
      ],
      fix: [
        "async def handle_event(event: dict) -> None:",
        '    if event["event_type"] == "provider.connection.error":',
        '        await flag_reconnect(event["user_id"], event["data"]["provider"]["slug"])',
        "        return",
        "    ...",
        "",
        '    member.connected = [p["slug"] for p in providers if p["status"] == "connected"]',
        '    member.needs_reconnect = [p["slug"] for p in providers if p["status"] == "error"]',
      ],
    },
    resolution: {
      rootCause:
        "The 7 Garmin connections went into error on Dec 4–5 because the stored credentials stopped working at Garmin (token refresh got a 401). Junction sent provider.connection.error for each one. PulseCoach's handler ignores that event, and its daily check counts every listed provider as connected without reading status.",
      whose:
        "Two parts. The connections breaking happens at the provider, and the fix is a reconnect. Not noticing is customer code. Syncing in the Garmin app can't help, because the link between Garmin and Junction is what broke.",
      escalate: {
        decision: "Not as a bug. One question to engineering.",
        why: "The customer-side gap is confirmed and explains what they see. But 7 of 10 members of one provider in about 36 hours is a lot of individual revokes. I'd ask engineering in one message whether Garmin token refreshes failed more than usual across teams on Dec 4–5. If yes, that's a provider-side incident and it changes the answer.",
      },
      replies: {
        operator: {
          to: "Tomás (operations, non-technical)",
          text: `Hi Tomás, thanks for the IDs. They made this quick to pin down.

Garmin itself isn't broken. Between Dec 4 and Dec 5, Garmin stopped accepting the saved login for 7 of your 10 pilot members. This usually happens when someone removes the app's access in their Garmin account, or the login stops renewing.

Junction sent your system an alert for each of them at the time. Your app doesn't act on that alert yet, which is why your admin page still says Connected. Syncing in the Garmin app can't fix it, because the link itself is what broke.

What to do now: ask these 7 members to reconnect Garmin in your app. It takes about a minute. pc_garmin_01 to pc_garmin_07, details below.

What changes on your side: two small fixes for your engineers (I've sent them the details) so this is caught automatically and the member is asked to reconnect.

For the rest of the ~40, send me their user IDs and I'll check each one. I'm also checking whether anything unusual happened with Garmin on Dec 4–5, and I'll tell you either way.`,
        },
        engineer: {
          to: "PulseCoach engineers",
          text: `Two things together explain "Connected" in your admin page while data stopped:

1. handle_event drops anything outside daily.data.* / historical.data.*. provider.connection.error was delivered for all 7 (your endpoint returned 204) and ignored.
2. reconcile_connections stores every provider in the GET /v2/user/providers/{user_id} response. That list includes broken connections, with status "error". Filter on status == "connected" and treat "error" as needs-reconnect.

The fix for the members is a fresh Link session: mint a new link token per click and send them through Link again. When they reconnect, a historical pull runs again. I'll confirm the Dec 4 to now gap fills in for these 7.`,
        },
      },
      followups: [
        "Doc check: the connection-errors guide frames reconnection as a normal part of the lifecycle. Is 'filter on status, not on presence' spelled out with an example? If not, suggest one line.",
        "Pattern to flag: if several customers have this same gap, a short 'handle provider.connection.error' checklist in the onboarding docs would prevent the ticket.",
      ],
    },
    sources: [
      { label: "Connection errors guide", url: "https://docs.junction.com/wearables/connecting-providers/connection-errors" },
      { label: "Link errors", url: "https://docs.junction.com/wearables/connecting-providers/errors" },
      { label: "Link flow", url: "https://docs.junction.com/wearables/connecting-providers/link_flow" },
    ],
    mock: "PulseCoach, Tomás, IDs, the log wording and service names, the abbreviated response shape and the customer code are invented. The connection lifecycle, provider.connection.error and re-Link as the fix follow Junction's public docs. Whether a reconnect fills the exact gap is something I'd confirm, not promise.",
  },
  {
    id: "lab",
    short: "A patient got two lab orders",
    arrivesAt: 6,
    priority: "high",
    from: "Rosa Delgado",
    role: "Lab operations coordinator, PulseCoach (non-technical)",
    channel: "Email, with notes from their backend engineer Leo",
    subject: "A patient got two lab orders",
    body: [
      "Hi Junction. Our patient pc_alice (Phoenix, AZ) now has two Lipid Panel walk-in orders, created 11 seconds apart on Tuesday at 15:00 UTC: 985d38f8… and 14588135…. We only clicked Order once.",
      "She got two confirmation emails and is worried about being billed twice.",
      "Leo (backend) says: “Our request timed out at about 15:00:10, so our client retried. The timeout must have been on your side, you were slow. Shouldn't your API know it's the same order?”",
      "Please cancel the duplicate and let us know it won't happen again.",
    ],
    facts: [
      ["Customer", "PulseCoach (fake)"],
      ["Environment", "production · US"],
      ["Patient", "pc_alice · 0fa7a2ae-…"],
      ["Orders", "985d38f8 (15:00:00) and 14588135 (15:00:11)"],
      ["Patient impact", "Yes: may go to the lab on either order; worried about billing"],
    ],
    ask: [
      "Already have: both order IDs, times, patient. Enough to act.",
      "Would ask Leo: the request code for creating orders, and their proxy or network logs between 15:00:00 and 15:00:10.",
      "First action, before debugging: get the duplicate cancelled so the patient can't use it.",
    ],
    statusPage: "Simulated check: no API or lab partner incident at 15:00 UTC on Tuesday.",
    flow: "lab",
    hops: ["customer"],
    hopNote:
      "The order API did what it was asked twice. The bug is in how the customer's app retries: each retry looks like a brand-new order.",
    logs: L(labLogs),
    queries: [
      { label: "This patient", q: "user:0fa7a2ae" },
      { label: "Order creates", q: "/v3/order" },
    ],
    findings: [
      "Two POST /v3/order requests, 11 seconds apart, with different trace IDs. Both returned 200 and created an order.",
      "The first one took 80 ms. Junction wasn't slow; the response left in under a tenth of a second. Whatever made their client wait 10 seconds happened after that, between us and them.",
      "Different requests with different idempotency keys are two orders by design. With the same key, the retry would have returned the first order.",
    ],
    tool: "orders",
    toolTitle: "Request comparison: why the retry became a second order",
    code: {
      file: "pulsecoach/labs.py (customer code)",
      intro: "Their order client. The retry loop is a good idea; one line inside it causes the duplicate.",
      lines: [
        "def create_order(patient, test_id):",
        "    for attempt in range(3):",
        "        try:",
        "            return http.post(",
        '                f"{JUNCTION_URL}/v3/order",',
        "                json=build_order(patient, test_id),",
        '                headers={"X-Idempotency-Key": str(uuid.uuid4())},',
        "                timeout=10,",
        "            )",
        "        except httpx.TimeoutException:",
        "            continue",
        "    raise OrderFailed(patient.id)",
      ],
      bug: [7],
      notes: [
        { line: 2, text: "Retrying on a timeout is right. A timeout means 'I don't know if it worked', which is exactly when idempotency matters." },
        { line: 7, text: "A new random key on every attempt. To Junction, attempt 2 is a different order, so it creates one." },
        { line: 8, text: "Ten seconds. Matches the retry at 15:00:11 in the logs." },
        { line: 10, text: "Only timeouts are retried. Good: a 400 (a rule like 'this lab doesn't serve this state') shouldn't be retried." },
      ],
      read: [
        "Inputs and output: a patient and a test in, the order response out, or an error after three tries.",
        "One sentence: create a lab order, retrying up to twice on timeouts.",
        "Trace one value: attempt 1 sends key A, times out on their side at 10 s. Attempt 2 builds the same body but key B. Junction sees key B for the first time and creates order 14588135.",
        "Trouble: line 7. The key is per attempt; it has to be per order.",
        "How I'd confirm: the two requests in our logs carry different keys and identical bodies.",
        "Fix: make the key once, from their own order ID, outside the loop, and reuse it on every attempt.",
      ],
      fix: [
        "def create_order(patient, test_id, internal_order_id):",
        '    key = f"pulsecoach-order-{internal_order_id}"   # one key per logical order',
        "    for attempt in range(3):",
        "        try:",
        '            return http.post(..., headers={"X-Idempotency-Key": key}, timeout=10)',
        "        except httpx.TimeoutException:",
        "            continue",
      ],
    },
    resolution: {
      rootCause:
        "The first order request succeeded in 80 ms, but PulseCoach's client didn't get the response within its 10-second timeout and retried. Each attempt generates a new idempotency key, so the retry was a new order.",
      whose:
        "Customer code. The API treated two different keys as two orders, which is what idempotency keys are for. Why their client didn't see an 80 ms response is on their network path, and their logs would show it.",
      escalate: {
        decision: "No engineering escalation. Hand-off to lab ops for the patient.",
        why: "Nothing on Junction's side misbehaved. The urgent part is the patient: cancel the duplicate before she goes to a lab, and have whoever owns billing questions confirm what she'll be charged. I don't promise 'you won't be charged' until that's confirmed.",
      },
      handoff:
        "Lab ops: cancel order 14588135 for pc_alice, confirm the original 985d38f8 is the one she should use, and confirm billing for the cancelled order.",
      replies: {
        operator: {
          to: "Rosa (lab operations, non-technical)",
          text: `Hi Rosa, thanks for flagging this quickly.

For Alice: we're cancelling the second order (14588135) now. Her first order (985d38f8) is the one she should use, and I'll confirm as soon as the cancellation is done. I've also asked our lab operations team to confirm what happens to any charge for the cancelled order. I'll come back to you today with the answer rather than guess.

Why it happened: when your system didn't hear back fast enough, it tried again. That's sensible, but each try was labelled as a new order, so both went through. Leo has a small change that makes retries safe. I've sent him the details.`,
        },
        engineer: {
          to: "Leo (backend engineer)",
          text: `Hi Leo, the logs show two separate requests 11 s apart, with different X-Idempotency-Key values and the same body. Both returned 200, so both created orders.

On timing: the first request finished in 80 ms on our side. Whatever held up the response for 10 s was after it left us. Your proxy or egress logs for 15:00:00 to 15:00:10 UTC should show it.

The fix: generate the key once per logical order (from your own order ID, for example) and reuse it on every retry. A retry with the same key gets the original response back instead of creating a new order. Retrying only on timeouts and not on 400s is right; keep that.

We're cancelling 14588135 on your behalf now.`,
        },
      },
      followups: [
        "Doc check: does the idempotency page include a retry example with the key created outside the loop? That one line prevents this whole ticket.",
        "Pattern to flag: two orders for the same patient and test within a minute, with different keys, is easy to detect. Worth asking whether a warning exists.",
      ],
    },
    sources: [
      { label: "Lab: idempotency", url: "https://docs.junction.com/lab/overview/idempotency" },
      { label: "Lab: test lifecycle and statuses", url: "https://docs.junction.com/lab/workflow/lab-test-lifecycle" },
    ],
    mock: "PulseCoach, Rosa, Leo, the patient, IDs, the idempotency key values, the log format and the customer code are invented. X-Idempotency-Key on order creation and the namespaced statuses follow Junction's public docs. How cancellation and billing work for a real customer is something I'd confirm with the team.",
  },
];
