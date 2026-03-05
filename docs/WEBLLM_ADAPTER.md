# WebLLM Adapter (Optional Path)

## Files

- `packages/ai-core/src/webllm-adapter.ts`
- `packages/ai-core/src/workers/webllm.worker.ts`
- `apps/web/src/lib/ai/webLlmRuntime.ts`

## What It Provides

1. WebLLM integration through `@mlc-ai/web-llm`
2. Model selection:
   - explicit `modelId`
   - ordered candidate list
   - fallback to first model in `appConfig.model_list`
3. Streaming support:
   - token-by-token callback via `onToken`
4. JSON output mode:
   - `response_format: { type: 'json_object' }`
   - JSON parse + optional Zod validation

## Runtime API

From `apps/web/src/lib/ai/webLlmRuntime.ts`:

- `initializeWebLlmRuntime(...)`
- `initializeWebLlmRuntimeFromEnv()`
- `runWebLlmText(...)`
- `runWebLlmJson(...)`
- `getWebLlmRuntimeStatus()`
- `listWebLlmModels()`
- `disposeWebLlmRuntime()`

## Environment Variables

- `VITE_WEBLLM_MODEL_ID` (optional)
- `VITE_WEBLLM_MODEL_CANDIDATES` (optional, comma-separated)

## Usage

```ts
import { initializeWebLlmRuntimeFromEnv, runWebLlmJson } from '@/lib/ai/webLlmRuntime';
import { z } from 'zod';

await initializeWebLlmRuntimeFromEnv();

const schema = z.object({
  action: z.string(),
  tasks: z.array(z.string()),
});

const result = await runWebLlmJson({
  messages: [
    { role: 'system', content: 'Return JSON only.' },
    { role: 'user', content: 'Summarize my top 3 tasks.' },
  ],
  stream: true,
  onToken: (token) => {
    // update UI progressively
  },
  schema,
});

console.log(result.data);
```
