# Solo Console

Solo Console is a productivity workspace for tracking tasks and progress. The monorepo contains a React web app, a Capacitor Android wrapper, shared packages and an optional Windows AI service.

## Run locally

Install Node.js 20 or later, pnpm 9 and Java 21. From the repository root:

```sh
pnpm install --frozen-lockfile
```

Copy `apps/web/.env.example` to `apps/web/.env.local`. Keep the Firebase values blank for the demo project and set `VITE_USE_EMULATORS=true`. In separate terminals, run:

```sh
pnpm dev:emulators
pnpm dev:web
```

Open the URL printed by Vite and select **Open local demo**. This creates an anonymous emulator account and two example tasks; changes are local and temporary. The Firebase emulators use local ports 9099 and 8080, and the emulator UI uses port 4000. In emulator mode both Firebase SDKs always target localhost, including during outages; start the emulators and retry if sign-in fails. Do not put production Firebase credentials in the local demo environment. Emulator data is not a backup. Optional AI features may require model downloads or a separately configured service.

## Checks

```sh
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm test:emulator:isolated
pnpm build
```

For the Chromium demo flow, install the Playwright browser with `pnpm exec playwright install chromium`, start the emulators and web app as above, then run `VITE_USE_EMULATORS=true pnpm exec playwright test --project=chromium` (on PowerShell, set `$env:VITE_USE_EMULATORS='true'` first). The browser tests create disposable local data, check persistence through reload, and simulate an Auth outage and retry.

The isolated emulator check uses project `demo-solo-console-isolated` and Firestore port 18081; it runs repository and security-rule tests followed by a synthetic benchmark. It does not require a Firebase account or production credentials. Do not point it at a real or shared database.

## Sync and security

Firestore listeners share a subscription per user and replay the most recent snapshot to later subscribers. A terminal listener error permits a new subscription, and in-flight UI requests are discarded on account changes. Firestore rules and tests restrict access to the authenticated user's data.

Firestore queues writes while offline and synchronizes them on reconnect. Concurrent updates to different fields were tested with two emulator clients. Firestore resolves conflicting writes to the same field by the last write that reaches the server; there is no application-level merge or conflict history. Persistent local cache depends on browser support, and an end-to-end test across physical devices has not been performed.

On one local run, the synthetic emulator benchmark wrote 250 tasks in 647 ms; 15 queries returned a median of 35 ms and p95 of 216 ms. These are development-machine emulator measurements, not production latency or load guarantees. Lazy-loading workspace routes reduced the uncompressed main JavaScript entry from approximately 584 KB to 254 KB in one local build. The Firebase chunk and optional AI/runtime assets remain large; model loading and production performance have not been benchmarked.

The plan and verification scope are in [docs/RELIABILITY_PLAN.md](docs/RELIABILITY_PLAN.md).
