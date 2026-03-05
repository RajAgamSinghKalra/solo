# Web ONNX Runtime Adapter (WebGPU + WASM)

## Files

- `packages/ai-core/src/webgpu-ort.ts`
- `packages/ai-core/src/workers/ort-inference.worker.ts`
- `packages/ai-core/src/ort-worker.types.ts`

## What It Provides

1. WebGPU capability detection (`isWebGpuAvailable()`)
2. Worker-based ONNX inference (`WebGpuOrtAdapter`)
3. Model loading + caching:
   - In-memory model byte cache
   - Cache Storage persistence (`solo-onnx-model-cache-v1`)
   - Session cache keyed by model + execution provider
4. Automatic fallback:
   - Try WebGPU first (when requested + available)
   - Fall back to WASM CPU if WebGPU fails or is unavailable

## Usage

```ts
import { createWebGpuOrtAdapter } from '@ai/webgpu-ort';

const adapter = createWebGpuOrtAdapter();

await adapter.initialize({
  model: {
    id: 'task-parser-v1',
    url: '/models/task-parser.onnx',
    cacheKey: 'task-parser-v1-q4',
  },
  preferredExecutionProvider: 'auto', // auto -> webgpu if available, else wasm
  usePersistentCache: true,
  wasm: {
    numThreads: 2,
    simd: true,
  },
});

const outputs = await adapter.runInference({
  feeds: {
    input_ids: {
      type: 'int32',
      dims: [1, 8],
      data: new Int32Array([101, 2023, 2003, 1037, 3231, 7953, 102, 0]),
    },
  },
});

await adapter.dispose();
```

## Web Runtime Helper

Use `apps/web/src/lib/ai/webAiRuntime.ts` for app-level integration:

- `initializeWebAiRuntime(...)`
- `initializeWebAiRuntimeFromEnv()` (`VITE_AI_MODEL_URL`, optional `VITE_AI_MODEL_ID`)
- `runWebAiInference(...)`
- `getWebAiRuntimeStatus()`
- `disposeWebAiRuntime()`

## Notes

- Inference execution happens inside a dedicated worker thread.
- The worker returns serialized tensor outputs (typed arrays + dims + tensor type).
- If `preferredExecutionProvider: 'webgpu'` is requested but fails at runtime, the worker retries using WASM.
