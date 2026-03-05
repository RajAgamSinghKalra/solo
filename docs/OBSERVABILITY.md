# Observability Guide (Prompt 12.1)

## Scope

This document covers web observability for Solo Console:

1. Error reporting with Sentry
2. Performance metrics capture in the browser
3. Firebase Analytics event tracking
4. Runtime log surfacing in the System Log widget

## Environment Variables

Set these in `apps/web/.env.development` and `apps/web/.env.production`:

- `VITE_FIREBASE_MEASUREMENT_ID`: Firebase Analytics measurement ID
- `VITE_SENTRY_DSN`: Sentry DSN for frontend error reporting
- `VITE_SENTRY_ENVIRONMENT`: environment label (for example `development`, `staging`, `production`)
- `VITE_SENTRY_TRACES_SAMPLE_RATE`: tracing sample rate in range `0..1`

## Runtime Wiring

- App bootstrap calls `initObservability()` from `apps/web/src/lib/observability.ts`.
- `AuthProvider` tracks:
  - `page_view` events on route changes
  - login/logout analytics events
  - Sentry/Firebase user context updates
- Global handlers report:
  - `window.error`
  - `window.unhandledrejection`
- Performance metrics captured:
  - `ttfb_ms`
  - `fcp_ms`
  - `lcp_ms`
  - `cls`

## System Log Panel

- Runtime observability events are written into `useSystemLogStore`.
- `SystemLogWidget` merges:
  - runtime observability entries
  - Firestore event entries
  - sync-status synthetic entries

This keeps operational signals visible in the in-app System Log without requiring a separate dashboard during development.

## Verification

Run:

```bash
pnpm test:observability
```

This static check verifies Sentry wiring, analytics hooks, performance observers, and system log integration are present in the codebase.
