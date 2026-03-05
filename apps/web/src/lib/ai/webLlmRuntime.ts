import {
  createWebLlmAdapter,
  type WebLlmAdapterStatus,
  type WebLlmCompletionOptions,
  type WebLlmMessageParam,
  type WebLlmJsonResult,
  type WebLlmTextResult,
} from '@ai/webllm-adapter';
import type { ZodType } from 'zod';

const webLlmAdapter = createWebLlmAdapter();

export async function initializeWebLlmRuntime(
  options: {
    modelId?: string;
    modelCandidates?: string[];
  } = {}
): Promise<WebLlmAdapterStatus> {
  return webLlmAdapter.initialize({
    modelId: options.modelId,
    modelCandidates: options.modelCandidates,
  });
}

export async function initializeWebLlmRuntimeFromEnv(): Promise<WebLlmAdapterStatus> {
  const modelId = import.meta.env.VITE_WEBLLM_MODEL_ID?.trim();
  const modelCandidates = import.meta.env.VITE_WEBLLM_MODEL_CANDIDATES?.split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  return initializeWebLlmRuntime({
    modelId: modelId || undefined,
    modelCandidates: modelCandidates && modelCandidates.length > 0 ? modelCandidates : undefined,
  });
}

export async function runWebLlmText(options: {
  messages: WebLlmMessageParam[];
  stream?: boolean;
  onToken?: (token: string, fullText: string) => void;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  stop?: string | string[];
  seed?: number;
  modelId?: string;
}): Promise<WebLlmTextResult> {
  const request: WebLlmCompletionOptions = {
    messages: options.messages,
    stream: options.stream,
    onToken: options.onToken,
    maxTokens: options.maxTokens,
    temperature: options.temperature,
    topP: options.topP,
    stop: options.stop,
    seed: options.seed,
    modelId: options.modelId,
  };

  return webLlmAdapter.complete(request);
}

export async function runWebLlmJson<T = unknown>(options: {
  messages: WebLlmMessageParam[];
  stream?: boolean;
  onToken?: (token: string, fullText: string) => void;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  stop?: string | string[];
  seed?: number;
  modelId?: string;
  schema?: ZodType<T>;
}): Promise<WebLlmJsonResult<T>> {
  return webLlmAdapter.completeJson<T>({
    messages: options.messages,
    stream: options.stream,
    onToken: options.onToken,
    maxTokens: options.maxTokens,
    temperature: options.temperature,
    topP: options.topP,
    stop: options.stop,
    seed: options.seed,
    modelId: options.modelId,
    schema: options.schema,
  });
}

export async function getWebLlmRuntimeStatus(): Promise<WebLlmAdapterStatus> {
  return webLlmAdapter.status;
}

export async function listWebLlmModels(): Promise<Array<{ modelId: string; modelUrl: string }>> {
  return webLlmAdapter.listModels();
}

export async function disposeWebLlmRuntime(): Promise<void> {
  await webLlmAdapter.dispose();
}
