# Android AI Integration Plan (NNAPI)

## Scope

This document defines Phase 8 / Prompt 8.1 for Android AI integration in Solo Console:

1. Architecture plan
2. Capacitor plugin design
3. Model packaging strategy
4. Complete API specification for JS <-> Android bridge

This plan targets on-device ONNX inference on Android with NNAPI acceleration when supported.

---

## Objectives

- Run the same AI features on Android that currently exist on web (`@solo/ai-core` runtime pattern).
- Prefer NNAPI for lower latency and battery impact; automatically fall back to CPU/XNNPACK.
- Keep web and Android integration shapes consistent so higher-level app code can share logic.
- Support offline inference after model is available on device.

## Non-goals (Phase 8.1)

- No iOS CoreML path in this phase.
- No server-side inference orchestration.
- No dynamic model fine-tuning on device.

---

## Current Baseline (Repo)

- Web AI path exists:
  - `packages/ai-core/src/webgpu-ort.ts`
  - `packages/ai-core/src/workers/ort-inference.worker.ts`
- Optional WebLLM path exists:
  - `packages/ai-core/src/webllm-adapter.ts`
- Android app shell exists (Capacitor):
  - `apps/android/capacitor.config.ts`

There is no Android-native AI runtime plugin yet.

---

## Target Architecture

## High-level flow

1. Web app layer calls a platform-neutral AI runtime facade.
2. On Android, facade delegates to Capacitor plugin (`SoloAiPlugin`).
3. Plugin invokes Kotlin `InferenceEngine`.
4. `InferenceEngine` uses ONNX Runtime Mobile with provider selection:
   - try `nnapi`
   - fallback `xnnpack/cpu`
5. Output tensors are serialized and returned to JS.

## Modules

### A. JS Runtime Layer (Web app)

- New runtime file (planned): `apps/web/src/lib/ai/androidAiRuntime.ts`
- Responsibilities:
  - feature detection (`Capacitor.getPlatform() === 'android'`)
  - plugin init/run/status/dispose wrappers
  - request/response validation
  - fallback to existing web runtime outside Android

### B. Capacitor Plugin Layer

- Planned plugin package id: `SoloAi`
- Planned native class:
  - `apps/android/android/app/src/main/java/com/soloconsole/ai/SoloAiPlugin.kt`
- Responsibilities:
  - input validation
  - lifecycle management for one active model session
  - conversion between JSON payload and native tensors
  - standardized error mapping

### C. Native Inference Engine Layer (Kotlin)

- Planned classes:
  - `InferenceEngine.kt` (session lifecycle, provider selection, run)
  - `TensorCodec.kt` (serialization/deserialization)
  - `ModelStore.kt` (asset/local model resolution)
- Threading:
  - single dedicated coroutine dispatcher for inference
  - serialized inference queue in v1 (one in-flight request)

### D. Model Storage Layer

- Bundled fallback model in APK assets.
- Optional updated model in app-private storage (`filesDir/models/...`).
- Manifest-based versioning and hash integrity checks.

---

## Capacitor Plugin Design

## Plugin identity

- Plugin name: `SoloAi`
- Capacitor call surface:
  - `initialize`
  - `runInference`
  - `getStatus`
  - `dispose`
  - `listModels` (optional but included in API for parity with WebLLM model discovery pattern)

## Lifecycle contract

1. `initialize` must run before `runInference`.
2. Re-initializing with the same model and provider is a no-op unless `forceReload=true`.
3. `dispose` unloads session and releases native resources.
4. Plugin state survives JS component remounts but not process death.

## Provider strategy

- `preferredExecutionProvider = "auto"`:
  - use NNAPI if device + model are compatible
  - else use CPU/XNNPACK
- `preferredExecutionProvider = "nnapi"`:
  - failover to CPU unless `strictProvider=true`
- `preferredExecutionProvider = "cpu"`:
  - always CPU/XNNPACK

---

## Model Packaging Strategy

## Model sources

### 1) Bundled model (required)

- Location: `apps/android/android/app/src/main/assets/models/`
- Use for first boot and offline guarantee.
- Recommended format: quantized ONNX (`int8`/`uint8` where accuracy allows).

### 2) Downloaded model (optional)

- Stored in app-private directory:
  - `${filesDir}/models/{modelId}/{version}/model.onnx`
- Accompanied by `manifest.json`:
  - `modelId`
  - `version`
  - `sha256`
  - `inputs`/`outputs` metadata
  - `minAppVersion`

## Resolution order

1. Valid downloaded model matching requested `modelId` and `version`.
2. Bundled asset model.
3. Return `MODEL_NOT_FOUND` error if none exist.

## Integrity and safety

- Verify SHA-256 before activating downloaded model.
- Reject model if hash mismatch or schema mismatch.
- Keep only latest `N` versions per model (default `N=2`) to cap disk use.

## Packaging recommendations

- Keep APK base model <= 25 MB when possible.
- Use ABI-aware splits to reduce download size.
- Maintain per-model metadata file for expected input/output tensor names and dtypes.

---

## API Specification (Complete)

All payloads are JSON-serializable and versioned under `apiVersion: "1"`.

## Type definitions (TypeScript contract)

```ts
export type AndroidExecutionProvider = 'auto' | 'nnapi' | 'cpu';
export type ActiveExecutionProvider = 'nnapi' | 'cpu' | null;
export type TensorType = 'float32' | 'float64' | 'int32' | 'int8' | 'uint8' | 'bool';

export interface SerializedTensor {
  type: TensorType;
  dims: number[];
  data: number[]; // v1 JSON array format
}

export type SerializedFeeds = Record<string, SerializedTensor>;

export interface AndroidAiModelDescriptor {
  id: string;
  source: 'asset' | 'local';
  assetPath?: string; // required when source='asset'
  localPath?: string; // required when source='local'
  version?: string;
  sha256?: string;
  cacheKey?: string;
}

export interface AndroidAiInitRequest {
  apiVersion: '1';
  model: AndroidAiModelDescriptor;
  preferredExecutionProvider?: AndroidExecutionProvider; // default: auto
  strictProvider?: boolean; // default: false
  forceReload?: boolean; // default: false
  threads?: number; // cpu threads hint
  enableFp16?: boolean; // nnapi hint
}

export interface AndroidAiStatus {
  initialized: boolean;
  modelId: string | null;
  modelVersion: string | null;
  activeExecutionProvider: ActiveExecutionProvider;
  nnapiSupported: boolean;
  lastErrorCode: string | null;
}

export interface AndroidAiInitResponse {
  apiVersion: '1';
  status: AndroidAiStatus;
}

export interface AndroidAiRunRequest {
  apiVersion: '1';
  requestId: string;
  feeds: SerializedFeeds;
  fetches?: string[];
  timeoutMs?: number; // default: 15000
}

export interface AndroidAiRunResponse {
  apiVersion: '1';
  requestId: string;
  outputs: SerializedFeeds;
  latencyMs: number;
  activeExecutionProvider: Exclude<ActiveExecutionProvider, null>;
}

export interface AndroidAiDisposeResponse {
  apiVersion: '1';
  disposed: true;
}

export interface AndroidAiModelInfo {
  id: string;
  version?: string;
  source: 'asset' | 'local';
}

export interface AndroidAiListModelsResponse {
  apiVersion: '1';
  models: AndroidAiModelInfo[];
}
```

## Plugin methods

### `initialize(request: AndroidAiInitRequest): Promise<AndroidAiInitResponse>`

- Validates model descriptor and provider hints.
- Loads or reuses model session.
- Returns active provider in status.

### `runInference(request: AndroidAiRunRequest): Promise<AndroidAiRunResponse>`

- Requires initialized session.
- Validates tensor shape/type names against model inputs.
- Runs inference and returns serialized output tensors.

### `getStatus(): Promise<AndroidAiStatus>`

- Returns current runtime state and provider.

### `dispose(): Promise<AndroidAiDisposeResponse>`

- Releases session and clears in-memory tensor caches.

### `listModels(): Promise<AndroidAiListModelsResponse>`

- Enumerates bundled and validated local models available to initialize.

## Error codes

- `NOT_INITIALIZED`
- `INVALID_ARGUMENT`
- `MODEL_NOT_FOUND`
- `MODEL_LOAD_FAILED`
- `MODEL_HASH_MISMATCH`
- `PROVIDER_UNAVAILABLE`
- `INFERENCE_FAILED`
- `TIMEOUT`
- `INTERNAL_ERROR`

## Error envelope

```ts
export interface AndroidAiError {
  code:
    | 'NOT_INITIALIZED'
    | 'INVALID_ARGUMENT'
    | 'MODEL_NOT_FOUND'
    | 'MODEL_LOAD_FAILED'
    | 'MODEL_HASH_MISMATCH'
    | 'PROVIDER_UNAVAILABLE'
    | 'INFERENCE_FAILED'
    | 'TIMEOUT'
    | 'INTERNAL_ERROR';
  message: string;
  requestId?: string;
  details?: Record<string, unknown>;
}
```

---

## Integration Plan (Implementation Sequence)

1. Add Capacitor plugin scaffolding (`SoloAiPlugin.kt` + registration).
2. Implement `initialize/getStatus/dispose` with empty inference stub and tests.
3. Integrate ONNX Runtime Mobile and CPU run path.
4. Add NNAPI provider selection + fallback behavior.
5. Add asset/local model resolution and hash verification.
6. Wire JS runtime wrapper and platform selection in app AI facade.
7. Add instrumentation logs and latency metrics.

---

## Test Plan

- Unit (Kotlin):
  - tensor codec correctness
  - provider selection logic
  - model resolver hash checks
- Instrumented Android tests:
  - initialize + inference on emulator (CPU fallback)
  - initialize + inference on physical device with NNAPI
  - dispose/reinitialize cycles
- JS integration tests:
  - runtime wrapper method contract
  - error mapping to app layer

---

## Risks and Mitigations

- NNAPI driver variance across OEM devices:
  - mitigate with CPU fallback and provider telemetry.
- Large model size:
  - mitigate with quantization + split packaging + local cache eviction.
- Serialization overhead via JSON arrays:
  - acceptable for v1; add base64/binary bridge optimization in v2.

---

## Definition of Done Status (Prompt 8.1)

- [ ] Document approved
- [x] API specification complete
