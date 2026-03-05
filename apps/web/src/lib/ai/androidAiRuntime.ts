type AndroidExecutionProvider = 'auto' | 'nnapi' | 'cpu';

export type AndroidTensorType = 'float32' | 'float64' | 'int32' | 'int8' | 'uint8' | 'bool';

export interface AndroidTensorPayload {
  type: AndroidTensorType;
  dims: number[];
  data: number[];
}

export type AndroidTensorMap = Record<string, AndroidTensorPayload>;

export interface AndroidModelDescriptor {
  id?: string;
  source?: 'asset' | 'local';
  assetPath?: string;
  localPath?: string;
  cacheKey?: string;
  sha256?: string;
}

export interface AndroidAiStatus {
  initialized: boolean;
  modelId: string | null;
  modelSha256: string | null;
  activeExecutionProvider: 'nnapi' | 'cpu' | null;
  nnapiSupported: boolean;
  cachedActionPlans: number;
  cacheHits: number;
}

export interface AndroidAiPlugin {
  initialize: (options?: {
    model?: AndroidModelDescriptor;
    preferredExecutionProvider?: AndroidExecutionProvider;
    strictProvider?: boolean;
    forceReload?: boolean;
    threads?: number;
  }) => Promise<AndroidAiStatus>;
  runInference: (payload: { feeds: AndroidTensorMap; fetches?: string[] }) => Promise<{
    outputs: AndroidTensorMap;
    latencyMs: number;
    activeExecutionProvider: 'nnapi' | 'cpu';
  }>;
  generateJsonActions: (payload: { prompt: string }) => Promise<{
    plan: unknown;
    planJson: string;
    isValidActionPlan: boolean;
  }>;
  getStatus: () => Promise<AndroidAiStatus>;
  dispose: () => Promise<{ disposed: true }>;
}

interface CapacitorLike {
  getPlatform?: () => string;
  Plugins?: {
    AiPlugin?: AndroidAiPlugin;
  };
}

function getCapacitor(): CapacitorLike | undefined {
  return (globalThis as { Capacitor?: CapacitorLike }).Capacitor;
}

function getAiPluginOrThrow(): AndroidAiPlugin {
  const capacitor = getCapacitor();
  if (!capacitor || capacitor.getPlatform?.() !== 'android') {
    throw new Error('Android AI runtime is only available on Android Capacitor builds.');
  }

  const plugin = capacitor.Plugins?.AiPlugin;
  if (!plugin) {
    throw new Error('AiPlugin is not registered in the Android native bridge.');
  }

  return plugin;
}

export function isAndroidAiAvailable(): boolean {
  const capacitor = getCapacitor();
  return Boolean(
    capacitor && capacitor.getPlatform?.() === 'android' && capacitor.Plugins?.AiPlugin
  );
}

export async function initializeAndroidAiRuntime(options?: {
  model?: AndroidModelDescriptor;
  preferredExecutionProvider?: AndroidExecutionProvider;
  strictProvider?: boolean;
  forceReload?: boolean;
  threads?: number;
}): Promise<AndroidAiStatus> {
  const plugin = getAiPluginOrThrow();
  return plugin.initialize(options);
}

export async function runAndroidAiInference(payload: {
  feeds: AndroidTensorMap;
  fetches?: string[];
}): Promise<{
  outputs: AndroidTensorMap;
  latencyMs: number;
  activeExecutionProvider: 'nnapi' | 'cpu';
}> {
  const plugin = getAiPluginOrThrow();
  return plugin.runInference(payload);
}

export async function runAndroidJsonActionInference(prompt: string): Promise<{
  plan: unknown;
  planJson: string;
  isValidActionPlan: boolean;
}> {
  const plugin = getAiPluginOrThrow();
  return plugin.generateJsonActions({ prompt });
}

export async function getAndroidAiStatus(): Promise<AndroidAiStatus> {
  const plugin = getAiPluginOrThrow();
  return plugin.getStatus();
}

export async function disposeAndroidAiRuntime(): Promise<void> {
  const plugin = getAiPluginOrThrow();
  await plugin.dispose();
}
