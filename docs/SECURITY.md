# Firestore Security Model

For full web/app hardening checklist (CSP, headers, local AI bridge validation), see:

- `docs/SECURITY_CHECKLIST.md`

## Overview

All data is isolated per-user under `/users/{uid}/`. Every read and write requires `request.auth.uid == userId`. There is no admin or cross-user access from the client.

## Access Matrix

| Collection                       | Read  | Create            | Update            | Delete   |
| -------------------------------- | ----- | ----------------- | ----------------- | -------- |
| `/users/{uid}`                   | Owner | Owner (validated) | Owner (validated) | ❌ Never |
| `/users/{uid}/tasks/{id}`        | Owner | Owner (validated) | Owner (validated) | Owner    |
| `/users/{uid}/days/{id}`         | Owner | Owner (validated) | Owner (validated) | Owner    |
| `/users/{uid}/layouts/{id}`      | Owner | Owner (validated) | Owner (validated) | Owner    |
| `/users/{uid}/events/{id}`       | Owner | Owner (validated) | ❌ Never          | ❌ Never |
| `/users/{uid}/achievements/{id}` | Owner | Owner             | Owner             | ❌ Never |
| Everything else                  | ❌    | ❌                | ❌                | ❌       |

## Validation Rules

### User Profile

- `uid` must match `request.auth.uid`
- `displayName`: string, 1–100 chars
- `level`: integer, 1–9999
- `totalXP`, `currentXP`: integer, 0–99,999,999

### Task

- `userId` must match `request.auth.uid`
- `title`: string, 1–200 chars
- `status`: enum `backlog | today | in-progress | completed | archived`
- `difficulty`: enum `E | D | C | B | A | S`
- `xpReward`: integer, 0–1000
- `description`: string, max 2000 (optional)
- `estimateMinutes`: integer, 0–1440 (optional)
- `priority`: integer, 1–5 (optional)
- `tags`: list, max 10 items (optional)

### Day Plan

- `userId` must match `request.auth.uid`
- `taskIds`: list (required)
- `blocks`: map (required)

### Layout

- `userId` must match `request.auth.uid`
- `name`: string, 1–100 chars
- `widgets`: list (required)

### Event (append-only)

- `userId` must match `request.auth.uid`
- `type`: string (required)
- `timestamp` (required)
- Updates and deletes are **always denied**

## Running Security Tests

```bash
# 1. Start emulators
pnpm dev:emulators

# 2. In another terminal, run tests
pnpm test:rules
```

## Catch-All Deny

Any path not explicitly matched is denied via:

```
match /{document=**} {
  allow read, write: if false;
}
```
