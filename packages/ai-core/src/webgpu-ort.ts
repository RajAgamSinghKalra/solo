import type {
  OrtModelDescriptor,
  OrtTensorType,
  OrtWasmOptions,
  OrtWorkerInitPayload,
  OrtWorkerRequest,
  OrtWorkerResponse,
  OrtWorkerStatus,
  SerializedOrtFeeds,
  SerializedOrtTensor,
} from './ort-worker.types';

export type {
  OrtModelDescriptor,
  OrtTensorType,
  OrtWasmOptions,
  OrtWorkerStatus,
  SerializedOrtFeeds,
  SerializedOrtTensor,
};

export interface OrtInferenceAdapterInitOptions {
  model: OrtModelDescriptor;
  preferredExecutionProvider?: 'auto' | 'webgpu' | 'wasm';
  forceReload?: boolean;
  usePersistentCache?: boolean;
  wasm?: OrtWasmOptions;
}

export interface OrtInferenceRunOptions {
  feeds: SerializedOrtFeeds;
  fetches?: string[];
}

interface Deferred<T> {
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

interface WorkerFactoryOptions {
  name?: string;
}

type WorkerFactory = (options?: WorkerFactoryOptions) => Worker;

export function isWebGpuAvailable(): boolean {
  const hasNavigatorGpu = Boolean((globalThis as { navigator?: { gpu?: unknown } }).navigator?.gpu);
  const isSecure =
    typeof globalThis.isSecureContext === 'boolean' ? globalThis.isSecureContext : true;
  return hasNavigatorGpu && isSecure;
}

function createDefaultWorkerFactory(): WorkerFactory {
  return () =>
    new Worker(new URL('./workers/ort-inference.worker.ts', import.meta.url), {
      type: 'module',
      name: 'solo-onnx-worker',
    });
}

function makeRequestId(counter: number): string {
  return `ort-${Date.now()}-${counter}`;
}

function toError(payload: { message: string; stack?: string }): Error {
  const error = new Error(payload.message);
  if (payload.stack) {
    error.stack = payload.stack;
  }
  return error;
}

export class WebGpuOrtAdapter {
  private worker: Worker | null = null;
  private requestCounter = 0;
  private readonly pending = new Map<string, Deferred<OrtWorkerResponse>>();
  private statusSnapshot: OrtWorkerStatus = {
    initialized: false,
    webGpuSupported: isWebGpuAvailable(),
    activeExecutionProvider: null,
    modelId: null,
  };

  constructor(private readonly workerFactory: WorkerFactory = createDefaultWorkerFactory()) {}

  get status(): OrtWorkerStatus {
    return this.statusSnapshot;
  }

  async initialize(options: OrtInferenceAdapterInitOptions): Promise<OrtWorkerStatus> {
    const preferredExecutionProvider =
      options.preferredExecutionProvider === 'auto' || !options.preferredExecutionProvider
        ? isWebGpuAvailable()
          ? 'webgpu'
          : 'wasm'
        : options.preferredExecutionProvider;

    const payload: OrtWorkerInitPayload = {
      model: options.model,
      preferredExecutionProvider,
      forceReload: options.forceReload ?? false,
      usePersistentCache: options.usePersistentCache ?? true,
      wasm: options.wasm,
    };

    const response = await this.postRequest({
      type: 'init',
      payload,
    });

    if (response.type !== 'init:ok') {
      throw new Error(`Unexpected response '${response.type}' for init request.`);
    }

    this.statusSnapshot = response.payload;
    return response.payload;
  }

  async runInference(options: OrtInferenceRunOptions): Promise<SerializedOrtFeeds> {
    const response = await this.postRequest({
      type: 'run',
      payload: {
        feeds: options.feeds,
        fetches: options.fetches,
      },
    });

    if (response.type !== 'run:ok') {
      throw new Error(`Unexpected response '${response.type}' for inference request.`);
    }

    return response.payload;
  }

  async getWorkerStatus(): Promise<OrtWorkerStatus> {
    const response = await this.postRequest({
      type: 'status',
      payload: undefined,
    });

    if (response.type !== 'status:ok') {
      throw new Error(`Unexpected response '${response.type}' for status request.`);
    }

    this.statusSnapshot = response.payload;
    return response.payload;
  }

  async dispose(): Promise<void> {
    if (!this.worker) return;

    try {
      await this.postRequest({
        type: 'dispose',
        payload: undefined,
      });
    } finally {
      this.worker?.terminate();
      this.worker = null;
      this.statusSnapshot = {
        initialized: false,
        webGpuSupported: isWebGpuAvailable(),
        activeExecutionProvider: null,
        modelId: null,
      };
    }
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;

    const worker = this.workerFactory({ name: 'solo-onnx-worker' });
    worker.onmessage = (event: MessageEvent<OrtWorkerResponse>) => {
      const response = event.data;
      const deferred = this.pending.get(response.requestId);
      if (!deferred) return;

      this.pending.delete(response.requestId);

      if (response.type === 'error') {
        deferred.reject(toError(response.payload));
        return;
      }

      if (response.type === 'init:ok' || response.type === 'status:ok') {
        this.statusSnapshot = response.payload;
      }

      deferred.resolve(response);
    };

    worker.onerror = (event) => {
      const fallbackError = new Error(event.message || 'ONNX worker crashed.');
      for (const [requestId, deferred] of this.pending.entries()) {
        this.pending.delete(requestId);
        deferred.reject(fallbackError);
      }
    };

    this.worker = worker;
    return worker;
  }

  private async postRequest(
    request:
      | {
          type: 'init';
          payload: OrtWorkerInitPayload;
        }
      | {
          type: 'run';
          payload: {
            feeds: SerializedOrtFeeds;
            fetches?: string[];
          };
        }
      | {
          type: 'status';
          payload: undefined;
        }
      | {
          type: 'dispose';
          payload: undefined;
        }
  ): Promise<OrtWorkerResponse> {
    const worker = this.ensureWorker();
    const requestId = makeRequestId(this.requestCounter++);

    let workerRequest: OrtWorkerRequest;
    switch (request.type) {
      case 'status':
      case 'dispose':
        workerRequest = {
          type: request.type,
          requestId,
        };
        break;
      case 'init':
        workerRequest = {
          type: 'init',
          requestId,
          payload: request.payload,
        };
        break;
      case 'run':
        workerRequest = {
          type: 'run',
          requestId,
          payload: request.payload,
        };
        break;
      default: {
        const neverType: never = request;
        throw new Error(`Unsupported request type: ${String(neverType)}`);
      }
    }

    const promise = new Promise<OrtWorkerResponse>((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
    });

    worker.postMessage(workerRequest);
    return promise;
  }
}

export function createWebGpuOrtAdapter(workerFactory?: WorkerFactory): WebGpuOrtAdapter {
  return new WebGpuOrtAdapter(workerFactory);
}
