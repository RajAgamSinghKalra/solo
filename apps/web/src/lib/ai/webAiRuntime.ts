import {
  createWebGpuOrtAdapter,
  isWebGpuAvailable,
  type OrtInferenceAdapterInitOptions,
  type OrtWorkerStatus,
  type SerializedOrtFeeds,
} from '@ai/webgpu-ort';

const runtimeAdapter = createWebGpuOrtAdapter();

let initializedModelId: string | null = null;

export function isWebGpuInferenceAvailable(): boolean {
  return isWebGpuAvailable();
}

export async function initializeWebAiRuntime(
  options: OrtInferenceAdapterInitOptions
): Promise<OrtWorkerStatus> {
  const status = await runtimeAdapter.initialize(options);
  initializedModelId = status.modelId;
  return status;
}

export async function initializeWebAiRuntimeFromEnv(): Promise<OrtWorkerStatus> {
  const modelUrl = import.meta.env.VITE_AI_MODEL_URL?.trim();
  if (!modelUrl) {
    throw new Error('VITE_AI_MODEL_URL is required to initialize Web AI runtime.');
  }

  const modelId = import.meta.env.VITE_AI_MODEL_ID?.trim() || 'solo-web-model';

  return initializeWebAiRuntime({
    model: {
      id: modelId,
      url: modelUrl,
      cacheKey: modelId,
    },
    preferredExecutionProvider: 'auto',
    usePersistentCache: true,
  });
}

export async function runWebAiInference(input: {
  feeds: SerializedOrtFeeds;
  fetches?: string[];
}): Promise<SerializedOrtFeeds> {
  if (!initializedModelId) {
    throw new Error('Web AI runtime is not initialized. Call initializeWebAiRuntime() first.');
  }

  return runtimeAdapter.runInference(input);
}

export async function getWebAiRuntimeStatus(): Promise<OrtWorkerStatus> {
  return runtimeAdapter.getWorkerStatus();
}

export async function disposeWebAiRuntime(): Promise<void> {
  await runtimeAdapter.dispose();
  initializedModelId = null;
}
