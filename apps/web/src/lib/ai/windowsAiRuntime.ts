type WindowsExecutionProvider = 'auto' | 'directml' | 'cpu';
type ActiveExecutionProvider = 'directml' | 'cpu' | null;
type TensorType = 'float32' | 'float64' | 'int32' | 'int8' | 'uint8' | 'bool';

export interface WindowsSerializedTensor {
  type: TensorType;
  dims: number[];
  data: number[];
}

export type WindowsSerializedFeeds = Record<string, WindowsSerializedTensor>;

export interface WindowsModelDescriptor {
  id: string;
  source: 'local';
  localPath: string;
  version?: string;
  sha256?: string;
}

export interface WindowsServiceStatus {
  initialized: boolean;
  modelId: string | null;
  modelVersion: string | null;
  activeExecutionProvider: ActiveExecutionProvider;
  directmlSupported: boolean;
  cache: {
    modelBytesEntries: number;
    sessionEntries: number;
    actionPlanEntries: number;
    actionPlanCacheHits: number;
  };
}

interface WindowsRuntimeConfig {
  baseUrl: string;
  token: string;
}

interface SoloWindowsGlobalConfig {
  baseUrl?: string;
  token?: string;
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

function getGlobalWindowsConfig(): SoloWindowsGlobalConfig | undefined {
  return (globalThis as { __SOLO_WINDOWS_AI__?: SoloWindowsGlobalConfig }).__SOLO_WINDOWS_AI__;
}

function assertLoopbackBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error(
      `Invalid Windows AI base URL '${baseUrl}'. Expected absolute URL, e.g. http://127.0.0.1:4789.`
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid Windows AI base URL protocol '${parsed.protocol}'.`);
  }

  if (!LOOPBACK_HOSTS.has(parsed.hostname)) {
    throw new Error(
      `Windows AI base URL must use loopback host. Received hostname '${parsed.hostname}'.`
    );
  }

  return `${parsed.protocol}//${parsed.host}`;
}

function assertTokenFormat(token: string): string {
  const sanitized = token.trim();
  if (sanitized.length < 24) {
    throw new Error('Windows AI token is too short. Expected at least 24 characters.');
  }

  if (!/^[A-Za-z0-9._-]+$/.test(sanitized)) {
    throw new Error('Windows AI token contains invalid characters.');
  }

  return sanitized;
}

function resolveWindowsRuntimeConfig(): WindowsRuntimeConfig {
  const globalConfig = getGlobalWindowsConfig();
  const baseUrl =
    globalConfig?.baseUrl?.trim() || import.meta.env.VITE_WINDOWS_AI_BASE_URL?.trim() || '';
  const token = globalConfig?.token?.trim() || import.meta.env.VITE_WINDOWS_AI_TOKEN?.trim() || '';

  if (!baseUrl) {
    throw new Error(
      'Windows AI base URL is not configured. Set VITE_WINDOWS_AI_BASE_URL or window.__SOLO_WINDOWS_AI__.baseUrl.'
    );
  }
  if (!token) {
    throw new Error(
      'Windows AI token is not configured. Set VITE_WINDOWS_AI_TOKEN or window.__SOLO_WINDOWS_AI__.token.'
    );
  }

  return {
    baseUrl: assertLoopbackBaseUrl(baseUrl),
    token: assertTokenFormat(token),
  };
}

async function requestWindowsAi<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
  } = {}
): Promise<T> {
  const config = resolveWindowsRuntimeConfig();
  if (!path.startsWith('/v1/')) {
    throw new Error(`Windows AI request path '${path}' is not allowed.`);
  }

  const response = await fetch(`${config.baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Solo-AI-Token': config.token,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const payload = (await response.json()) as {
    error?: {
      code?: string;
      message?: string;
    };
  };

  if (!response.ok) {
    const code = payload.error?.code ?? 'UNKNOWN';
    const message =
      payload.error?.message ?? `Windows AI request failed with status ${response.status}`;
    throw new Error(`${code}: ${message}`);
  }

  return payload as T;
}

export function isWindowsAiRuntimeConfigured(): boolean {
  try {
    resolveWindowsRuntimeConfig();
    return true;
  } catch {
    return false;
  }
}

export async function probeWindowsAiService(): Promise<boolean> {
  if (!isWindowsAiRuntimeConfigured()) return false;
  try {
    await requestWindowsAi<{ apiVersion: string; status: WindowsServiceStatus }>('/v1/status');
    return true;
  } catch {
    return false;
  }
}

export async function getWindowsAiStatus(): Promise<WindowsServiceStatus> {
  const response = await requestWindowsAi<{ apiVersion: '1'; status: WindowsServiceStatus }>(
    '/v1/status'
  );
  return response.status;
}

export async function initializeWindowsAiRuntime(options: {
  model: WindowsModelDescriptor;
  preferredExecutionProvider?: WindowsExecutionProvider;
  strictProvider?: boolean;
  forceReload?: boolean;
}): Promise<WindowsServiceStatus> {
  const response = await requestWindowsAi<{ apiVersion: '1'; status: WindowsServiceStatus }>(
    '/v1/init',
    {
      method: 'POST',
      body: {
        apiVersion: '1',
        model: options.model,
        preferredExecutionProvider: options.preferredExecutionProvider ?? 'auto',
        strictProvider: options.strictProvider ?? false,
        forceReload: options.forceReload ?? false,
      },
    }
  );
  return response.status;
}

export async function runWindowsAiInference(options: {
  requestId: string;
  feeds: WindowsSerializedFeeds;
  fetches?: string[];
}): Promise<{
  apiVersion: '1';
  requestId: string;
  outputs: WindowsSerializedFeeds;
  latencyMs: number;
  activeExecutionProvider: Exclude<ActiveExecutionProvider, null>;
}> {
  return requestWindowsAi('/v1/infer', {
    method: 'POST',
    body: {
      apiVersion: '1',
      requestId: options.requestId,
      feeds: options.feeds,
      fetches: options.fetches,
    },
  });
}

export async function runWindowsJsonActionInference(options: {
  requestId: string;
  prompt: string;
}): Promise<{
  apiVersion: '1';
  requestId: string;
  planJson: string;
  plan: unknown;
  isValidActionPlan: boolean;
  latencyMs: number;
}> {
  return requestWindowsAi('/v1/generate-actions', {
    method: 'POST',
    body: {
      apiVersion: '1',
      requestId: options.requestId,
      prompt: options.prompt,
      mode: 'strict-json',
    },
  });
}

export async function disposeWindowsAiRuntime(): Promise<void> {
  await requestWindowsAi('/v1/dispose', {
    method: 'POST',
    body: {
      apiVersion: '1',
    },
  });
}
