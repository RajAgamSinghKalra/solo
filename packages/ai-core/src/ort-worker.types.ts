export type OrtTensorType = 'float32' | 'float64' | 'int32' | 'int8' | 'uint8' | 'bool';

export type OrtTensorData = Float32Array | Float64Array | Int32Array | Int8Array | Uint8Array;

export interface SerializedOrtTensor {
  type: OrtTensorType;
  dims: number[];
  data: OrtTensorData;
}

export type SerializedOrtFeeds = Record<string, SerializedOrtTensor>;

export interface OrtModelDescriptor {
  id: string;
  url: string;
  cacheKey?: string;
}

export interface OrtWasmOptions {
  numThreads?: number;
  simd?: boolean;
  proxy?: boolean;
  wasmPaths?: string | Record<string, string>;
}

export interface OrtWorkerInitPayload {
  model: OrtModelDescriptor;
  preferredExecutionProvider: 'webgpu' | 'wasm';
  forceReload?: boolean;
  usePersistentCache?: boolean;
  wasm?: OrtWasmOptions;
}

export interface OrtWorkerRunPayload {
  feeds: SerializedOrtFeeds;
  fetches?: string[];
}

export interface OrtWorkerStatus {
  initialized: boolean;
  webGpuSupported: boolean;
  activeExecutionProvider: 'webgpu' | 'wasm' | null;
  modelId: string | null;
}

export type OrtWorkerRequest =
  | {
      type: 'init';
      requestId: string;
      payload: OrtWorkerInitPayload;
    }
  | {
      type: 'run';
      requestId: string;
      payload: OrtWorkerRunPayload;
    }
  | {
      type: 'status';
      requestId: string;
    }
  | {
      type: 'dispose';
      requestId: string;
    };

export interface WorkerErrorPayload {
  message: string;
  stack?: string;
}

export type OrtWorkerResponse =
  | {
      type: 'init:ok';
      requestId: string;
      payload: OrtWorkerStatus;
    }
  | {
      type: 'run:ok';
      requestId: string;
      payload: SerializedOrtFeeds;
    }
  | {
      type: 'status:ok';
      requestId: string;
      payload: OrtWorkerStatus;
    }
  | {
      type: 'dispose:ok';
      requestId: string;
      payload: { disposed: true };
    }
  | {
      type: 'error';
      requestId: string;
      payload: WorkerErrorPayload;
    };
