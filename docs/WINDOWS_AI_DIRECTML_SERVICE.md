# Windows AI Local Inference Service (DirectML) - Architecture

## Scope

This document defines Phase 9 / Prompt 9.1 for Windows local AI inference:

1. Architecture document
2. Deployment options
3. API specification
4. Threat model

Target: run local ONNX inference on Windows with DirectML acceleration and CPU fallback.

---

## Objectives

- Provide a Windows-native inference runtime equivalent to current web/android AI paths.
- Prefer GPU acceleration through DirectML when available.
- Keep a stable API contract that app layers can call from web/desktop shells.
- Support offline operation after model install.
- Prevent exposure of the local inference service to remote networks.

## Non-goals (Phase 9.1)

- No cloud inference orchestration in this phase.
- No model training/fine-tuning.
- No cross-machine remote inference endpoint.

---

## Current Baseline

- Existing AI runtime patterns:
  - web worker ONNX runtime: `packages/ai-core/src/webgpu-ort.ts`
  - Android native runtime/plugin: `apps/android/android/app/src/main/java/com/soloconsole/app/ai/`
- No Windows runtime module exists yet.

---

## Proposed Architecture

## High-level flow

1. App runtime (web app in desktop shell) calls a Windows bridge client.
2. Bridge client calls local `solo-ai-service` (loopback HTTP or named pipe).
3. Service validates request + auth token.
4. Inference runtime loads ONNX model, selects DirectML provider if possible.
5. Service runs inference and returns typed tensor outputs or AI JSON action plans.

## Core components

### A. Service Host (`solo-ai-service.exe`)

- Single local process owned by current user.
- Exposes API endpoints:
  - lifecycle (`/v1/init`, `/v1/status`, `/v1/dispose`)
  - tensor inference (`/v1/infer`)
  - JSON action generation (`/v1/generate-actions`)
- Listens only on:
  - `127.0.0.1:<port>` and/or
  - Windows named pipe `\\.\pipe\solo-ai-service`

### B. Inference Runtime Layer

- ONNX Runtime with provider strategy:
  - try `directml`
  - fallback `cpu`
- Keeps in-memory session cache keyed by:
  - `modelId + modelVersion + provider + optimizationLevel`
- Optional memory guardrails:
  - max model size
  - max tensor payload bytes
  - request timeout

### C. Model Manager

- Model sources:
  - packaged model with installer
  - downloaded model in app-data cache
- Verifies model hash (`sha256`) before activation.
- Maintains local model manifest with metadata:
  - input/output schema
  - version
  - minimum service version

### D. Bridge Client (JS/TS)

- Planned location: `apps/web/src/lib/ai/windowsAiRuntime.ts`
- Responsibilities:
  - platform detection
  - auth token exchange
  - request retries for service cold-start
  - error mapping to app-level domain errors

### E. Observability

- Structured logs (JSON lines) in local app-data directory.
- No prompt/model output persisted unless debug mode is enabled.
- Telemetry is opt-in and redacted.

---

## Deployment Options

## Option 1: Bundled sidecar process (Recommended)

- Bundle `solo-ai-service.exe` with desktop app installer.
- Launch on demand at app startup.
- Bind to loopback + short-lived auth token.

Pros:

- Simple user flow, no admin requirement.
- Easy version alignment with desktop app release.

Cons:

- Per-user process management required.

## Option 2: Windows Service (Background service)

- Install as Windows Service.
- App communicates via named pipe/loopback.

Pros:

- Persistent availability and centralized updates.

Cons:

- Elevated install path and more operational complexity.
- Bigger attack surface if misconfigured.

## Option 3: Portable local binary (developer mode)

- User manually starts service binary.
- App connects to configured endpoint.

Pros:

- Fast for local development and debugging.

Cons:

- Weak lifecycle control and more configuration errors.

## Recommendation

Use Option 1 for production, Option 3 for local development, avoid Option 2 unless enterprise deployment requires it.

---

## Provider and Runtime Strategy

- `preferredExecutionProvider = "auto"`:
  - choose `directml` when compatible GPU/device is available
  - fallback to `cpu` otherwise
- `preferredExecutionProvider = "directml"`:
  - fallback to `cpu` unless `strictProvider=true`
- `preferredExecutionProvider = "cpu"`:
  - force CPU execution

Model/session caching:

- model byte cache on disk (`%LOCALAPPDATA%\SoloConsole\ai\models`)
- in-memory session cache with LRU eviction
- prompt/action-plan cache for repeated requests (optional)

---

## API Specification (v1)

All requests use:

- Base URL: `http://127.0.0.1:{port}/v1`
- Headers:
  - `Content-Type: application/json`
  - `X-Solo-AI-Token: <sessionToken>`
- Response content type: `application/json`

## Shared types

```ts
export type WindowsExecutionProvider = 'auto' | 'directml' | 'cpu';
export type ActiveExecutionProvider = 'directml' | 'cpu' | null;
export type TensorType = 'float32' | 'float64' | 'int32' | 'int8' | 'uint8' | 'bool';

export interface SerializedTensor {
  type: TensorType;
  dims: number[];
  data: number[];
}

export type SerializedFeeds = Record<string, SerializedTensor>;

export interface ModelDescriptor {
  id: string;
  source: 'packaged' | 'local';
  localPath?: string;
  version?: string;
  sha256?: string;
  cacheKey?: string;
}

export interface ServiceStatus {
  initialized: boolean;
  modelId: string | null;
  modelVersion: string | null;
  activeExecutionProvider: ActiveExecutionProvider;
  directmlSupported: boolean;
  cache: {
    modelBytesEntries: number;
    sessionEntries: number;
    actionPlanEntries: number;
    actionPlanCacheHits: number;
  };
}
```

## `POST /init`

Request:

```ts
export interface InitRequest {
  apiVersion: '1';
  model: ModelDescriptor;
  preferredExecutionProvider?: WindowsExecutionProvider;
  strictProvider?: boolean;
  forceReload?: boolean;
  intraOpNumThreads?: number;
  requestTimeoutMs?: number;
}
```

Response:

```ts
export interface InitResponse {
  apiVersion: '1';
  status: ServiceStatus;
}
```

## `POST /infer`

Request:

```ts
export interface InferRequest {
  apiVersion: '1';
  requestId: string;
  feeds: SerializedFeeds;
  fetches?: string[];
  timeoutMs?: number;
}
```

Response:

```ts
export interface InferResponse {
  apiVersion: '1';
  requestId: string;
  outputs: SerializedFeeds;
  latencyMs: number;
  activeExecutionProvider: Exclude<ActiveExecutionProvider, null>;
}
```

## `POST /generate-actions`

Request:

```ts
export interface GenerateActionsRequest {
  apiVersion: '1';
  requestId: string;
  prompt: string;
  mode?: 'strict-json' | 'best-effort'; // default strict-json
}
```

Response:

```ts
export interface GenerateActionsResponse {
  apiVersion: '1';
  requestId: string;
  planJson: string;
  plan: unknown;
  isValidActionPlan: boolean;
  latencyMs: number;
}
```

## `GET /status`

Response:

```ts
export interface StatusResponse {
  apiVersion: '1';
  status: ServiceStatus;
}
```

## `POST /dispose`

Response:

```ts
export interface DisposeResponse {
  apiVersion: '1';
  disposed: true;
}
```

## Error envelope

```ts
export interface WindowsAiError {
  code:
    | 'UNAUTHORIZED'
    | 'NOT_INITIALIZED'
    | 'INVALID_ARGUMENT'
    | 'MODEL_NOT_FOUND'
    | 'MODEL_HASH_MISMATCH'
    | 'MODEL_LOAD_FAILED'
    | 'PROVIDER_UNAVAILABLE'
    | 'INFERENCE_FAILED'
    | 'TIMEOUT'
    | 'RESOURCE_LIMIT'
    | 'INTERNAL_ERROR';
  message: string;
  requestId?: string;
  details?: Record<string, unknown>;
}
```

---

## Threat Model

## Assets to protect

- Local model files and manifests.
- User prompts and generated plans.
- Service availability and host resources (GPU/CPU/RAM).
- Integrity of inference outputs.

## Trust boundaries

1. Desktop app process <-> local inference service.
2. Local user context <-> other local processes on same machine.
3. Model source (packaged/downloaded) <-> runtime loader.

## Primary threats and mitigations

### 1) Unauthorized local API access

Threat:

- Another local process calls loopback API and abuses compute.

Mitigations:

- Bind to `127.0.0.1` only.
- Require per-session bearer token (`X-Solo-AI-Token`).
- Rotate token at app launch; never persist in plaintext logs.
- Optional named-pipe ACL restricted to current user SID.

### 2) Model tampering

Threat:

- Replaced local model executes unexpected graph or causes crashes.

Mitigations:

- SHA-256 verification against signed manifest.
- Reject unsigned or mismatched model versions.
- Load models only from allowlisted directories.

### 3) Denial of service (resource exhaustion)

Threat:

- Oversized tensor payloads or high request rate consume memory/GPU.

Mitigations:

- Max request body size and tensor shape limits.
- Concurrent request cap (default: 1-2 in v1).
- Timeouts and circuit-breaker cooldown.
- LRU cache eviction with memory budget.

### 4) Prompt/data leakage via logs

Threat:

- Sensitive prompt content written to plaintext logs.

Mitigations:

- Default log policy: no prompt or output content.
- Structured redaction for any error details.
- Debug logging gated by explicit user opt-in.

### 5) Local privilege escalation via service install

Threat:

- Service installed with elevated privileges increases blast radius.

Mitigations:

- Prefer per-user sidecar process (non-admin).
- Avoid running as system service by default.
- Signed binaries and installer integrity checks.

### 6) Supply-chain compromise

Threat:

- Malicious runtime dependency or tampered binary.

Mitigations:

- Reproducible build pipeline.
- Code signing for service executable.
- SBOM generation and dependency scanning in CI.

## Residual risks

- Driver-level GPU instability can still crash inference process.
- Same-user malicious local process may still attempt abuse if token is exposed.
- Availability risk remains under extreme memory pressure on low-end systems.

---

## Implementation Plan (Phase 9.2+)

1. Build Rust/C++/C# service prototype using ONNX Runtime + DirectML provider.
2. Implement auth token handshake and loopback binding hardening.
3. Add model manifest and hash verification path.
4. Add JS runtime client wrapper in `apps/web/src/lib/ai/windowsAiRuntime.ts`.
5. Add integration tests for init/infer/status/dispose and error codes.

---

## Definition of Done Status (Prompt 9.1)

- [ ] Architecture approved
- [x] Threat model documented
