# Android Native AI Bridge (Prompt 8.2)

## Implemented Files

- `apps/android/android/app/src/main/java/com/soloconsole/app/ai/LocalLlmEngine.kt`
- `apps/android/android/app/src/main/java/com/soloconsole/app/ai/AiPlugin.kt`
- `apps/android/android/app/src/main/java/com/soloconsole/app/MainActivity.java`
- `apps/android/android/app/src/test/java/com/soloconsole/app/ai/LocalLlmEngineTest.kt`
- `apps/web/src/lib/ai/androidAiRuntime.ts`

## Plugin Methods

- `initialize(options)`
- `runInference({ feeds, fetches })`
- `generateJsonActions({ prompt })`
- `getStatus()`
- `dispose()`

Plugin name: `AiPlugin`

## Runtime Behavior

- ONNX Runtime Mobile is used for local inference.
- Provider strategy:
  - `auto` -> tries `nnapi` first, falls back to `cpu`.
  - `nnapi` -> tries NNAPI, with optional strict failure behavior.
  - `cpu` -> always CPU.
- Caching:
  - model bytes cache (`ConcurrentHashMap`) keyed by model descriptor.
  - action-plan cache (LRU) for repeated prompts.

## Model Packaging

Put local ONNX models in:

- `apps/android/android/app/src/main/assets/models/`

Default expected model path:

- `models/solo-local-llm.onnx`

## Test Coverage Added

- `fallbackActionPlan_hasRequiredDslShape`
- `promptActionCache_tracksHits_andEvictsOldEntries`

## Run Tests

From `apps/android/android`:

```bash
./gradlew test
```
