# Security Hardening Checklist (Prompt 11.2)

## Scope

This checklist covers:

1. Web delivery hardening (CSP + headers)
2. Local Windows AI bridge hardening (local-only + token validation)
3. Configuration/input validation
4. Automated verification

---

## Checklist

### A. Web CSP + headers

- [x] `Content-Security-Policy` set in Firebase Hosting headers.
- [x] `X-Frame-Options: DENY`.
- [x] `X-Content-Type-Options: nosniff`.
- [x] `Referrer-Policy: strict-origin-when-cross-origin`.
- [x] `Permissions-Policy` set to deny unused sensitive APIs.
- [x] `Strict-Transport-Security` enabled for HTTPS deployments.
- [x] `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy` set.

### B. Validation hardening

- [x] Windows AI runtime base URL restricted to loopback hosts only.
- [x] Windows AI token format validated (length + character class).
- [x] Windows AI request path restricted to `/v1/*`.
- [x] Shared schema validation remains active for Firestore data and domain types.

### C. Local service hardening

- [x] Windows AI service binds to `127.0.0.1`.
- [x] Token auth required for all `/v1/*` routes.
- [x] Loopback client check enforced.
- [x] JSON API responses marked `Cache-Control: no-store`.

### D. Testing and verification

- [x] Automated security checks implemented (`scripts/security-hardening.test.mjs`).
- [x] Security checks wired to `pnpm test:security`.
- [x] Security checks pass in this workspace.

---

## Test Command

```bash
pnpm test:security
```

This command verifies:

- required Firebase Hosting security headers
- CSP directive presence
- dev/preview security header wiring in Vite
- loopback/token validation in Windows AI runtime client
- local-only/token enforcement in Windows AI service
