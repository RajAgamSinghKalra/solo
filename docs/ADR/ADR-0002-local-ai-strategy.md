# ADR-0002: Local AI Strategy

**Status:** Accepted
**Date:** 2026-03-05
**Deciders:** Solo Console Team

## Context

Solo Console requires AI capabilities for:

1. **Natural language task parsing** — Convert messy text into structured quests
2. **Daily planning** — Suggest time-blocked schedules based on task difficulty
3. **Categorization** — Auto-tag and prioritize tasks
4. **Conversational interface** — Chat-based system control via AI Console widget

A core product requirement is **privacy-first**: no user data should leave the device for AI processing. This means all inference must run locally using on-device models.

## Decision

### Architecture: ONNX Runtime with Platform-Specific Execution Providers

```
┌─────────────────────────────────────────────┐
│              AI Action Layer                 │
│  (Structured schemas, validators, prompts)   │
├─────────────────────────────────────────────┤
│           Platform Adapter Layer             │
│  Abstracts runtime differences per platform  │
├──────────┬──────────────┬───────────────────┤
│   Web    │   Android    │     Windows       │
│ WebGPU   │   NNAPI      │    DirectML       │
│ EP       │   EP         │    EP             │
├──────────┴──────────────┴───────────────────┤
│            ONNX Runtime                      │
│  (Unified model format across platforms)     │
└─────────────────────────────────────────────┘
```

### Platform-Specific Execution Providers

| Platform           | Execution Provider | Hardware Target         | Model Format   |
| ------------------ | ------------------ | ----------------------- | -------------- |
| **Web (PWA)**      | WebGPU EP          | GPU via browser         | ONNX (INT8/Q4) |
| **Web (fallback)** | WASM EP            | CPU via WebAssembly     | ONNX (INT8)    |
| **Android**        | NNAPI EP           | NPU/GPU via Android HAL | ONNX (Q4)      |
| **Windows**        | DirectML EP        | GPU via DirectX 12      | ONNX (FP16/Q4) |

### Model Selection Strategy

For MVP, we target **small language models** (< 2B parameters) that can run efficiently on consumer hardware:

| Task           | Recommended Model     | Size  | Quantization |
| -------------- | --------------------- | ----- | ------------ |
| Task parsing   | Phi-3-mini            | ~1.3B | Q4_K_M       |
| Categorization | DistilBERT fine-tuned | ~66M  | INT8         |
| Embeddings     | all-MiniLM-L6-v2      | ~22M  | FP16         |

### MVP Approach: Stub → Progressive Enhancement

1. **Phase 1 (Current):** Rule-based stub responses in the AI Console widget. No model download required.
2. **Phase 2:** ONNX Runtime Web integration with WebGPU for task parsing and categorization.
3. **Phase 3:** Full conversational AI with Phi-3-mini or equivalent small LLM.

This progressive approach ensures:

- The app is functional immediately (no model download blocking first use)
- Users can opt-in to downloading the AI model
- Graceful fallback if hardware doesn't support WebGPU

### AI Action Safety

All AI outputs are validated through a strict schema before any system action is taken:

```typescript
// Whitelist of allowed AI actions
const AllowedActions = z.discriminatedUnion('type', [
  z.object({ type: z.literal('createTask'), ... }),
  z.object({ type: z.literal('updateTask'), ... }),
  z.object({ type: z.literal('categorizeTasks'), ... }),
  z.object({ type: z.literal('suggestSchedule'), ... }),
]);

// Destructive actions ALWAYS require user confirmation
const DestructiveActions = ['deleteTask', 'resetLayout', 'clearAllData'];
```

### Web Worker Isolation

All AI inference runs in a dedicated Web Worker to prevent UI thread blocking:

```
Main Thread (UI)          Web Worker (AI)
     │                         │
     │── "parse these tasks" ──►│
     │                         │── Load ONNX model
     │                         │── Run inference
     │◄── structured result ───│
     │                         │
```

## Alternatives Considered

| Option                    | Pros                                              | Cons                                 | Verdict    |
| ------------------------- | ------------------------------------------------- | ------------------------------------ | ---------- |
| **ONNX Runtime**          | Cross-platform, optimized EPs, wide model support | Model conversion required            | ✅ Chosen  |
| WebLLM                    | Easy WebGPU LLM deployment                        | Web-only, less control over EPs      | ❌ Backup  |
| Transformers.js           | HuggingFace ecosystem                             | Slower than ONNX, limited EP support | ❌         |
| Cloud API (OpenAI/Gemini) | Best quality, zero device load                    | Violates privacy-first principle     | ❌ Hard no |
| TensorFlow Lite           | Mobile-optimized                                  | No WebGPU EP, fragmented web story   | ❌         |

## Consequences

### Positive

- **Zero data leakage** — All inference is on-device
- **No API costs** — No per-token billing
- **Offline capable** — AI works without internet after model download
- **Cross-platform** — ONNX format works on all target platforms

### Negative

- **Model download size** — Users must download 500MB–2GB for full LLM capability
- **Hardware requirements** — WebGPU requires modern browsers (Chrome 113+, Edge 113+)
- **Inference quality** — Small local models < cloud API quality (acceptable trade-off)
- **Development complexity** — Platform-specific EP configuration

### Risks

- WebGPU adoption is still growing; WASM fallback is necessary for older browsers
- ONNX model conversion from PyTorch/HuggingFace may require optimization passes
- Memory pressure on mobile devices with large models

## Related

- [ADR-0001: Stack Choice](./ADR-0001-stack-choice.md)
- `packages/ai-core/` — AI abstraction layer implementation
