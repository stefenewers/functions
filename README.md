# A day on the support desk

An unofficial simulation of the first minutes of a Product Engineer, Support shift at a health-data API company, built from [Junction](https://docs.junction.com)'s public docs. Not affiliated with or endorsed by Junction.

Three tickets arrive on a simulated clock. Each one is worked the same way:

1. **Ticket**: what's known, what to ask, status page first.
2. **Logs**: search and slice (`status:4xx`, `user:…`, `svix:…`, `event:…`), pin evidence.
3. **Inspect**: one tool per ticket:
   - a webhook signature test that runs HMAC-SHA256 in the browser on the raw body and on the re-serialised body
   - a connection check comparing what the API reports with what the customer's admin page shows
   - a request comparison showing why a retry with a new idempotency key became a second lab order
4. **Code**: the customer's Python, read line by line.
5. **Resolve**: root cause, whose problem it is, whether to escalate, a reply for an operator and one for an engineer, and case notes.

## What's real and what's invented
- **Follows the public docs:** webhook signing over the raw body and the retry schedule; the connection lifecycle and `provider.connection.error`; idempotency keys on lab orders.
- **Invented:** the customer (PulseCoach), every person, ID and secret, the log format and service names, and the internal tool views.
- **Where the logs come from:** recorded runs of a local mock API I built for practice.

## Run it
```bash
npm install
npm run dev        # http://localhost:3000
npm test           # query, signing and json.dumps checks (cross-checked against Python)
```

Next.js 16 · React 19 · Tailwind 4. Static and client-only: no backend, no environment variables.

Built with Claude Code.
