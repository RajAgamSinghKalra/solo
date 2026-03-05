import { z, type ZodType } from 'zod';
import type {
  AppConfig as WebLlmAppConfig,
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionFinishReason,
  ChatCompletionMessageParam,
  InitProgressReport,
  LogLevel as WebLlmLogLevel,
  WebWorkerMLCEngine,
} from '@mlc-ai/web-llm';

type WebLlmModule = typeof import('@mlc-ai/web-llm');

export const DEFAULT_WEBLLM_MODEL_CANDIDATES = [
  'Llama-3.2-1B-Instruct-q4f16_1-MLC',
  'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
  'Phi-3.5-mini-instruct-q4f16_1-MLC',
] as const;

export interface WebLlmModelInfo {
  modelId: string;
  modelUrl: string;
}

export interface WebLlmAdapterStatus {
  initialized: boolean;
  selectedModelId: string | null;
  availableModelIds: string[];
  streamingSupported: true;
  jsonOutputSupported: true;
  mode: 'webworker';
}

export interface WebLlmInitOptions {
  modelId?: string;
  modelCandidates?: string[];
  appConfig?: WebLlmAppConfig;
  initProgressCallback?: (report: InitProgressReport) => void;
  logLevel?: WebLlmLogLevel;
  forceReload?: boolean;
}

export interface WebLlmCompletionOptions {
  messages: ChatCompletionMessageParam[];
  modelId?: string;
  stream?: boolean;
  onToken?: (token: string, fullText: string) => void;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  stop?: string | string[];
  seed?: number;
  jsonMode?: boolean;
}

export type WebLlmMessageParam = ChatCompletionMessageParam;

export interface WebLlmTextResult {
  text: string;
  finishReason: ChatCompletionFinishReason | null;
  streamed: boolean;
}

export interface WebLlmJsonResult<T> extends WebLlmTextResult {
  data: T;
}

function getContentFromMessage(message: unknown): string {
  if (!message || typeof message !== 'object') return '';
  const maybeContent = (message as { content?: unknown }).content;
  if (typeof maybeContent === 'string') return maybeContent;
  if (Array.isArray(maybeContent)) {
    return maybeContent
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const maybeText = (item as { text?: unknown }).text;
          if (typeof maybeText === 'string') return maybeText;
        }
        return '';
      })
      .join('');
  }
  return '';
}

function resolveSelectedModelId(
  availableModelIds: string[],
  options: {
    modelId?: string;
    modelCandidates?: string[];
  }
): string {
  if (availableModelIds.length === 0) {
    throw new Error('No WebLLM models found in appConfig.model_list.');
  }

  if (options.modelId) {
    if (availableModelIds.includes(options.modelId)) {
      return options.modelId;
    }
    throw new Error(`Requested WebLLM model '${options.modelId}' is not available.`);
  }

  const requestedCandidates = [
    ...(options.modelCandidates ?? []),
    ...DEFAULT_WEBLLM_MODEL_CANDIDATES,
  ];
  const firstCandidate = requestedCandidates.find((candidate) =>
    availableModelIds.includes(candidate)
  );
  if (firstCandidate) return firstCandidate;

  return availableModelIds[0];
}

export class WebLlmAdapter {
  private module: WebLlmModule | null = null;
  private worker: Worker | null = null;
  private engine: WebWorkerMLCEngine | null = null;

  private statusSnapshot: WebLlmAdapterStatus = {
    initialized: false,
    selectedModelId: null,
    availableModelIds: [],
    streamingSupported: true,
    jsonOutputSupported: true,
    mode: 'webworker',
  };

  get status(): WebLlmAdapterStatus {
    return this.statusSnapshot;
  }

  async listModels(appConfig?: WebLlmAppConfig): Promise<WebLlmModelInfo[]> {
    const module = await this.getModule();
    const resolvedConfig = appConfig ?? module.prebuiltAppConfig;
    return resolvedConfig.model_list.map((model) => ({
      modelId: model.model_id,
      modelUrl: model.model,
    }));
  }

  async initialize(options: WebLlmInitOptions = {}): Promise<WebLlmAdapterStatus> {
    const module = await this.getModule();
    const appConfig = options.appConfig ?? module.prebuiltAppConfig;
    const availableModelIds = appConfig.model_list.map((model) => model.model_id);
    const selectedModelId = resolveSelectedModelId(availableModelIds, {
      modelId: options.modelId,
      modelCandidates: options.modelCandidates,
    });

    if (
      !options.forceReload &&
      this.engine &&
      this.statusSnapshot.initialized &&
      this.statusSnapshot.selectedModelId === selectedModelId
    ) {
      return this.statusSnapshot;
    }

    await this.dispose();

    const worker = new Worker(new URL('./workers/webllm.worker.ts', import.meta.url), {
      type: 'module',
      name: 'solo-webllm-worker',
    });

    try {
      const engine = await module.CreateWebWorkerMLCEngine(worker, selectedModelId, {
        appConfig,
        initProgressCallback: options.initProgressCallback,
        logLevel: options.logLevel ?? 'WARN',
      });

      this.worker = worker;
      this.engine = engine;
      this.statusSnapshot = {
        initialized: true,
        selectedModelId,
        availableModelIds,
        streamingSupported: true,
        jsonOutputSupported: true,
        mode: 'webworker',
      };
      return this.statusSnapshot;
    } catch (error) {
      worker.terminate();
      throw error;
    }
  }

  async complete(options: WebLlmCompletionOptions): Promise<WebLlmTextResult> {
    if (!this.engine || !this.statusSnapshot.initialized) {
      throw new Error('WebLLM adapter is not initialized. Call initialize() first.');
    }

    const shouldStream = options.stream ?? typeof options.onToken === 'function';
    const baseRequest = {
      messages: options.messages,
      model: options.modelId ?? this.statusSnapshot.selectedModelId ?? undefined,
      temperature: options.temperature,
      top_p: options.topP,
      max_tokens: options.maxTokens,
      stop: options.stop,
      seed: options.seed,
      response_format: options.jsonMode ? ({ type: 'json_object' } as const) : undefined,
    };

    if (shouldStream) {
      const stream = (await this.engine.chat.completions.create({
        ...baseRequest,
        stream: true,
      })) as AsyncIterable<ChatCompletionChunk>;

      let fullText = '';
      let finishReason: ChatCompletionFinishReason | null = null;
      for await (const chunk of stream) {
        for (const choice of chunk.choices) {
          const token = choice.delta?.content ?? '';
          if (token) {
            fullText += token;
            options.onToken?.(token, fullText);
          }
          if (choice.finish_reason) {
            finishReason = choice.finish_reason;
          }
        }
      }

      return {
        text: fullText,
        finishReason,
        streamed: true,
      };
    }

    const completion = (await this.engine.chat.completions.create({
      ...baseRequest,
      stream: false,
    })) as ChatCompletion;

    const primaryChoice = completion.choices[0];
    const text = getContentFromMessage(primaryChoice?.message);
    return {
      text,
      finishReason: primaryChoice?.finish_reason ?? null,
      streamed: false,
    };
  }

  async completeJson<T = unknown>(options: {
    messages: ChatCompletionMessageParam[];
    modelId?: string;
    stream?: boolean;
    onToken?: (token: string, fullText: string) => void;
    maxTokens?: number;
    temperature?: number;
    topP?: number;
    stop?: string | string[];
    seed?: number;
    schema?: ZodType<T>;
  }): Promise<WebLlmJsonResult<T>> {
    const result = await this.complete({
      ...options,
      jsonMode: true,
    });

    let parsed: unknown;
    try {
      parsed = JSON.parse(result.text);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`WebLLM JSON parse failed: ${message}`);
    }

    const data = options.schema ? options.schema.parse(parsed) : (parsed as T);
    return {
      ...result,
      data,
    };
  }

  async dispose(): Promise<void> {
    try {
      if (this.engine) {
        await this.engine.unload();
      }
    } finally {
      if (this.worker) {
        this.worker.terminate();
      }

      this.engine = null;
      this.worker = null;
      this.statusSnapshot = {
        initialized: false,
        selectedModelId: null,
        availableModelIds: [],
        streamingSupported: true,
        jsonOutputSupported: true,
        mode: 'webworker',
      };
    }
  }

  private async getModule(): Promise<WebLlmModule> {
    if (this.module) return this.module;
    this.module = await import('@mlc-ai/web-llm');
    return this.module;
  }
}

export function createWebLlmAdapter(): WebLlmAdapter {
  return new WebLlmAdapter();
}

export const WebLlmJsonSchema = z.object({
  data: z.unknown(),
});
