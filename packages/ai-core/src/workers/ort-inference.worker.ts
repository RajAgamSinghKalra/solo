/// <reference lib="webworker" />

import * as ort from 'onnxruntime-web';
import type {
  OrtModelDescriptor,
  OrtTensorData,
  OrtTensorType,
  OrtWorkerInitPayload,
  OrtWorkerRequest,
  OrtWorkerResponse,
  OrtWorkerStatus,
  SerializedOrtFeeds,
  SerializedOrtTensor,
} from '../ort-worker.types';

const MODEL_CACHE_NAME = 'solo-onnx-model-cache-v1';

const modelByteCache = new Map<string, Uint8Array>();
const sessionCache = new Map<string, ort.InferenceSession>();

let activeSession: ort.InferenceSession | null = null;
let activeExecutionProvider: 'webgpu' | 'wasm' | null = null;
let activeModelId: string | null = null;

function getWorkerStatus(): OrtWorkerStatus {
  return {
    initialized: activeSession !== null,
    webGpuSupported: detectWebGpuSupport(),
    activeExecutionProvider,
    modelId: activeModelId,
  };
}

function detectWebGpuSupport(): boolean {
  const maybeNavigator = (globalThis as { navigator?: { gpu?: unknown } }).navigator;
  return Boolean(maybeNavigator?.gpu);
}

function modelCacheKey(model: OrtModelDescriptor): string {
  return model.cacheKey ?? `${model.id}:${model.url}`;
}

function withCacheBuster(url: string, cacheKey: string): string {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}solo_model_cache=${encodeURIComponent(cacheKey)}`;
}

function normalizeTensorType(type: string): OrtTensorType {
  switch (type) {
    case 'float32':
    case 'float64':
    case 'int32':
    case 'int8':
    case 'uint8':
    case 'bool':
      return type;
    default:
      throw new Error(`Unsupported tensor type '${type}' from ONNX output.`);
  }
}

function isTypedArray(value: unknown): value is OrtTensorData {
  return (
    value instanceof Float32Array ||
    value instanceof Float64Array ||
    value instanceof Int32Array ||
    value instanceof Int8Array ||
    value instanceof Uint8Array
  );
}

function cloneTensorData(data: OrtTensorData): OrtTensorData {
  if (data instanceof Float32Array) return data.slice();
  if (data instanceof Float64Array) return data.slice();
  if (data instanceof Int32Array) return data.slice();
  if (data instanceof Int8Array) return data.slice();
  return data.slice();
}

function serializeOutputTensor(tensor: ort.Tensor): SerializedOrtTensor {
  if (!isTypedArray(tensor.data)) {
    throw new Error(`Unsupported output tensor data for '${tensor.type}'.`);
  }

  return {
    type: normalizeTensorType(tensor.type),
    dims: [...tensor.dims],
    data: cloneTensorData(tensor.data),
  };
}

function deserializeFeeds(feeds: SerializedOrtFeeds): Record<string, ort.Tensor> {
  const tensors: Record<string, ort.Tensor> = {};

  for (const [name, serialized] of Object.entries(feeds)) {
    tensors[name] = new ort.Tensor(serialized.type, serialized.data, serialized.dims);
  }

  return tensors;
}

function configureWasm(options?: OrtWorkerInitPayload['wasm']): void {
  if (!options) return;

  if (typeof options.numThreads === 'number') {
    ort.env.wasm.numThreads = options.numThreads;
  }
  if (typeof options.simd === 'boolean') {
    ort.env.wasm.simd = options.simd;
  }
  if (typeof options.proxy === 'boolean') {
    ort.env.wasm.proxy = options.proxy;
  }
  if (options.wasmPaths) {
    ort.env.wasm.wasmPaths = options.wasmPaths;
  }
}

async function openModelCacheIfAvailable(): Promise<Cache | null> {
  const maybeCaches = (globalThis as { caches?: CacheStorage }).caches;
  if (!maybeCaches) return null;

  try {
    return await maybeCaches.open(MODEL_CACHE_NAME);
  } catch {
    return null;
  }
}

async function fetchModelBytes(
  model: OrtModelDescriptor,
  options: {
    forceReload: boolean;
    usePersistentCache: boolean;
  }
): Promise<Uint8Array> {
  const key = modelCacheKey(model);

  if (!options.forceReload) {
    const inMemory = modelByteCache.get(key);
    if (inMemory) return inMemory;
  } else {
    modelByteCache.delete(key);
  }

  const cacheStorage = options.usePersistentCache ? await openModelCacheIfAvailable() : null;
  const cacheRequest = new Request(withCacheBuster(model.url, key));

  let response: Response | null = null;
  if (!options.forceReload && cacheStorage) {
    const cachedResponse = await cacheStorage.match(cacheRequest);
    response = cachedResponse ?? null;
  }

  if (!response) {
    response = await fetch(model.url);
    if (!response.ok) {
      throw new Error(`Failed to download model '${model.id}' (${response.status}).`);
    }

    if (cacheStorage) {
      await cacheStorage.put(cacheRequest, response.clone());
    }
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  modelByteCache.set(key, bytes);
  return bytes;
}

async function createSessionForProvider(
  provider: 'webgpu' | 'wasm',
  modelBytes: Uint8Array
): Promise<ort.InferenceSession> {
  return ort.InferenceSession.create(modelBytes, {
    executionProviders: [provider],
    graphOptimizationLevel: 'all',
  });
}

function sessionCacheKey(model: OrtModelDescriptor, provider: 'webgpu' | 'wasm'): string {
  return `${modelCacheKey(model)}:${provider}`;
}

async function loadSession(payload: OrtWorkerInitPayload): Promise<{
  session: ort.InferenceSession;
  executionProvider: 'webgpu' | 'wasm';
}> {
  const cacheKeyForPreferred = sessionCacheKey(payload.model, payload.preferredExecutionProvider);
  if (!payload.forceReload && sessionCache.has(cacheKeyForPreferred)) {
    return {
      session: sessionCache.get(cacheKeyForPreferred) as ort.InferenceSession,
      executionProvider: payload.preferredExecutionProvider,
    };
  }

  const modelBytes = await fetchModelBytes(payload.model, {
    forceReload: payload.forceReload ?? false,
    usePersistentCache: payload.usePersistentCache ?? true,
  });

  const canUseWebGpu = payload.preferredExecutionProvider === 'webgpu' && detectWebGpuSupport();
  if (canUseWebGpu) {
    try {
      const webGpuSession = await createSessionForProvider('webgpu', modelBytes);
      sessionCache.set(sessionCacheKey(payload.model, 'webgpu'), webGpuSession);
      return { session: webGpuSession, executionProvider: 'webgpu' };
    } catch {
      // WebGPU provider unavailable or failed at runtime. Fall through to WASM.
    }
  }

  const wasmCacheKey = sessionCacheKey(payload.model, 'wasm');
  if (!payload.forceReload && sessionCache.has(wasmCacheKey)) {
    return {
      session: sessionCache.get(wasmCacheKey) as ort.InferenceSession,
      executionProvider: 'wasm',
    };
  }

  const wasmSession = await createSessionForProvider('wasm', modelBytes);
  sessionCache.set(wasmCacheKey, wasmSession);
  return { session: wasmSession, executionProvider: 'wasm' };
}

async function handleInit(requestId: string, payload: OrtWorkerInitPayload): Promise<void> {
  configureWasm(payload.wasm);
  const { session, executionProvider } = await loadSession(payload);

  activeSession = session;
  activeExecutionProvider = executionProvider;
  activeModelId = payload.model.id;

  postMessage({
    type: 'init:ok',
    requestId,
    payload: getWorkerStatus(),
  } satisfies OrtWorkerResponse);
}

async function handleRun(
  requestId: string,
  payload: {
    feeds: SerializedOrtFeeds;
    fetches?: string[];
  }
): Promise<void> {
  if (!activeSession) {
    throw new Error('Inference requested before worker initialization.');
  }

  const ortFeeds = deserializeFeeds(payload.feeds);
  const outputMap =
    payload.fetches && payload.fetches.length > 0
      ? await activeSession.run(ortFeeds, payload.fetches as readonly string[])
      : await activeSession.run(ortFeeds);
  const serializedOutputs: SerializedOrtFeeds = {};

  for (const [name, tensor] of Object.entries(outputMap)) {
    serializedOutputs[name] = serializeOutputTensor(tensor);
  }

  postMessage({
    type: 'run:ok',
    requestId,
    payload: serializedOutputs,
  } satisfies OrtWorkerResponse);
}

function handleStatus(requestId: string): void {
  postMessage({
    type: 'status:ok',
    requestId,
    payload: getWorkerStatus(),
  } satisfies OrtWorkerResponse);
}

function handleDispose(requestId: string): void {
  activeSession = null;
  activeExecutionProvider = null;
  activeModelId = null;

  postMessage({
    type: 'dispose:ok',
    requestId,
    payload: { disposed: true },
  } satisfies OrtWorkerResponse);
}

function postWorkerError(requestId: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;

  postMessage({
    type: 'error',
    requestId,
    payload: {
      message,
      stack,
    },
  } satisfies OrtWorkerResponse);
}

addEventListener('message', (event: MessageEvent<OrtWorkerRequest>) => {
  const request = event.data;

  void (async () => {
    try {
      switch (request.type) {
        case 'init':
          await handleInit(request.requestId, request.payload);
          break;
        case 'run':
          await handleRun(request.requestId, request.payload);
          break;
        case 'status':
          handleStatus(request.requestId);
          break;
        case 'dispose':
          handleDispose(request.requestId);
          break;
        default: {
          const neverType: never = request;
          throw new Error(`Unsupported worker request: ${String(neverType)}`);
        }
      }
    } catch (error) {
      postWorkerError(request.requestId, error);
    }
  })();
});
