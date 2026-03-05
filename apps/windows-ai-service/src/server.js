import { Buffer } from 'node:buffer';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';

const HOST = '127.0.0.1';
const PORT = Number(process.env.SOLO_AI_PORT ?? 4789);
const TOKEN_FILE =
  process.env.SOLO_AI_TOKEN_FILE ??
  path.join(os.homedir(), 'AppData', 'Local', 'SoloConsole', 'windows-ai-service', 'token');

const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_ACTION_CACHE_SIZE = 64;
const ACTION_DSL_VERSION = '1.0.0';

const state = {
  initialized: false,
  modelId: null,
  modelVersion: null,
  activeExecutionProvider: null,
  directmlSupported: process.platform === 'win32',
  token: '',
  session: null,
  sessionKey: null,
  ort: null,
  sessionCache: new Map(),
  actionPlanCache: new Map(),
  actionPlanCacheHits: 0,
};

function jsonResponse(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
  res.end(body);
}

function errorResponse(res, statusCode, code, message, requestId, details) {
  jsonResponse(res, statusCode, {
    error: {
      code,
      message,
      requestId: requestId ?? undefined,
      details: details ?? undefined,
    },
  });
}

function getRemoteAddress(req) {
  const remote = req.socket.remoteAddress ?? '';
  return remote.startsWith('::ffff:') ? remote.slice(7) : remote;
}

function isLoopback(req) {
  const remote = getRemoteAddress(req);
  return remote === '127.0.0.1' || remote === '::1' || remote === '';
}

async function readRequestJson(req) {
  const chunks = [];
  let total = 0;

  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      throw new ServiceError('RESOURCE_LIMIT', `Request body exceeds ${MAX_BODY_BYTES} bytes.`);
    }
    chunks.push(chunk);
  }

  if (chunks.length === 0) return {};

  const raw = Buffer.concat(chunks).toString('utf8');
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new ServiceError('INVALID_ARGUMENT', 'Request body must be valid JSON.', error);
  }
}

function ensureTokenAuthorized(req) {
  const provided = req.headers['x-solo-ai-token'];
  if (!provided || typeof provided !== 'string' || provided !== state.token) {
    throw new ServiceError('UNAUTHORIZED', 'Missing or invalid X-Solo-AI-Token header.');
  }
}

async function ensureToken() {
  if (process.env.SOLO_AI_TOKEN?.trim()) {
    state.token = process.env.SOLO_AI_TOKEN.trim();
    return state.token;
  }

  if (existsSync(TOKEN_FILE)) {
    const content = (await readFile(TOKEN_FILE, 'utf8')).trim();
    if (content) {
      state.token = content;
      return state.token;
    }
  }

  const generated = randomBytes(32).toString('hex');
  const dir = path.dirname(TOKEN_FILE);
  await mkdir(dir, { recursive: true });
  await writeFile(TOKEN_FILE, generated, { encoding: 'utf8' });
  state.token = generated;
  return state.token;
}

function evictOldestCacheEntry(map) {
  const first = map.keys().next().value;
  if (first !== undefined) {
    map.delete(first);
  }
}

function setActionPlanCache(key, value) {
  if (state.actionPlanCache.has(key)) {
    state.actionPlanCache.delete(key);
  }
  state.actionPlanCache.set(key, value);
  if (state.actionPlanCache.size > MAX_ACTION_CACHE_SIZE) {
    evictOldestCacheEntry(state.actionPlanCache);
  }
}

function getActionPlanCache(key) {
  const cached = state.actionPlanCache.get(key);
  if (!cached) return null;
  state.actionPlanCache.delete(key);
  state.actionPlanCache.set(key, cached);
  state.actionPlanCacheHits += 1;
  return structuredClone(cached);
}

function normalizePrompt(prompt) {
  return String(prompt ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function inferScheduledBlock(prompt) {
  if (prompt.includes('afternoon')) return 'afternoon';
  if (prompt.includes('evening') || prompt.includes('night')) return 'evening';
  return 'morning';
}

function inferDifficulty(prompt) {
  if (prompt.includes('urgent') || prompt.includes('critical')) return 'A';
  if (prompt.includes('hard') || prompt.includes('complex')) return 'B';
  if (prompt.includes('easy') || prompt.includes('simple')) return 'E';
  return 'C';
}

function inferPriority(prompt) {
  if (prompt.includes('urgent') || prompt.includes('critical')) return 5;
  if (prompt.includes('important')) return 4;
  if (prompt.includes('low')) return 2;
  return 3;
}

function inferEstimateMinutes(prompt) {
  const match = prompt.match(/(\d{1,3})\s*(min|mins|minute|minutes|h|hr|hour|hours)/);
  if (!match) return 30;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return 30;
  const unit = match[2];
  const minutes = unit.startsWith('h') ? value * 60 : value;
  return Math.max(5, Math.min(240, minutes));
}

function inferTags(prompt) {
  const tags = ['windows', 'local-ai'];
  if (prompt.includes('plan')) tags.push('planning');
  if (prompt.includes('study')) tags.push('learning');
  if (prompt.includes('code') || prompt.includes('dev')) tags.push('development');
  if (prompt.includes('workout')) tags.push('health');
  return [...new Set(tags)].slice(0, 5);
}

function buildActionPlan(promptRaw) {
  const normalized = normalizePrompt(promptRaw);
  const titleSource = normalized || 'ai generated task';
  const title = titleSource.slice(0, 120);
  const task = {
    title,
    description: String(promptRaw ?? '')
      .trim()
      .slice(0, 300),
    difficulty: inferDifficulty(normalized),
    estimateMinutes: inferEstimateMinutes(normalized),
    scheduledBlock: inferScheduledBlock(normalized),
    tags: inferTags(normalized),
    category: 'AI',
    priority: inferPriority(normalized),
  };

  return {
    version: ACTION_DSL_VERSION,
    title: 'Windows Local Action Plan',
    rationale: 'Generated locally by the Windows DirectML service.',
    operations: [
      {
        id: `op-${Date.now()}-1`,
        type: 'createTask',
        reason: 'Local Windows AI generated this action plan.',
        requiresConfirmation: false,
        payload: { task },
      },
    ],
  };
}

function isValidActionPlan(plan) {
  if (!plan || typeof plan !== 'object') return false;
  if (plan.version !== ACTION_DSL_VERSION) return false;
  if (!Array.isArray(plan.operations) || plan.operations.length === 0) return false;
  const op = plan.operations[0];
  return Boolean(op?.id && op?.type && op?.reason && typeof op?.requiresConfirmation === 'boolean');
}

function mapProviderName(provider) {
  if (provider === 'dml') return 'directml';
  return 'cpu';
}

class ServiceError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
    this.cause = cause;
  }
}

async function loadOrtModule() {
  if (state.ort) return state.ort;
  try {
    const module = await import('onnxruntime-node');
    state.ort = module.default ?? module;
    return state.ort;
  } catch (error) {
    throw new ServiceError(
      'MODEL_LOAD_FAILED',
      'onnxruntime-node is not installed. Run pnpm install in apps/windows-ai-service.',
      error
    );
  }
}

async function sha256File(filePath) {
  const data = await readFile(filePath);
  return createHash('sha256').update(data).digest('hex');
}

function parseModelDescriptor(input) {
  const model = input?.model;
  if (!model || typeof model !== 'object') {
    throw new ServiceError('INVALID_ARGUMENT', 'init requires model descriptor.');
  }
  const modelId = String(model.id ?? '').trim();
  const localPath = String(model.localPath ?? '').trim();
  if (!modelId) {
    throw new ServiceError('INVALID_ARGUMENT', 'model.id is required.');
  }
  if (!localPath) {
    throw new ServiceError(
      'INVALID_ARGUMENT',
      'model.localPath is required for Node DirectML service.'
    );
  }
  return {
    modelId,
    modelVersion: String(model.version ?? '').trim() || null,
    localPath,
    sha256:
      String(model.sha256 ?? '')
        .trim()
        .toLowerCase() || null,
  };
}

async function createInferenceSession(modelPath, preferredProvider, strictProvider) {
  const ort = await loadOrtModule();
  const providerOrder =
    preferredProvider === 'directml'
      ? ['dml', 'cpu']
      : preferredProvider === 'cpu'
        ? ['cpu']
        : ['dml', 'cpu'];

  let lastError = null;
  for (const provider of providerOrder) {
    try {
      const session = await ort.InferenceSession.create(modelPath, {
        executionProviders: [provider],
      });
      return { session, provider: mapProviderName(provider) };
    } catch (error) {
      lastError = error;
      if (preferredProvider === 'directml' && strictProvider && provider === 'dml') {
        throw new ServiceError(
          'PROVIDER_UNAVAILABLE',
          `DirectML provider failed in strict mode: ${error?.message ?? 'unknown error'}`,
          error
        );
      }
    }
  }

  throw new ServiceError(
    'MODEL_LOAD_FAILED',
    `Unable to initialize any execution provider. Last error: ${lastError?.message ?? 'unknown error'}`,
    lastError
  );
}

async function handleInit(body) {
  const preferredRaw = String(body.preferredExecutionProvider ?? 'auto').toLowerCase();
  const preferredExecutionProvider =
    preferredRaw === 'directml' || preferredRaw === 'cpu' ? preferredRaw : 'auto';
  const strictProvider = Boolean(body.strictProvider);
  const forceReload = Boolean(body.forceReload);
  const model = parseModelDescriptor(body);

  if (!existsSync(model.localPath)) {
    throw new ServiceError('MODEL_NOT_FOUND', `Model file not found: ${model.localPath}`);
  }

  if (model.sha256) {
    const actual = await sha256File(model.localPath);
    if (actual !== model.sha256) {
      throw new ServiceError(
        'MODEL_HASH_MISMATCH',
        `Model SHA-256 mismatch: expected=${model.sha256} actual=${actual}`
      );
    }
  }

  const stats = await stat(model.localPath);
  const sessionKey = `${model.modelId}:${model.modelVersion ?? 'v0'}:${stats.mtimeMs}:${preferredExecutionProvider}`;

  if (!forceReload && state.sessionCache.has(sessionKey)) {
    const cached = state.sessionCache.get(sessionKey);
    state.session = cached.session;
    state.sessionKey = sessionKey;
    state.initialized = true;
    state.modelId = model.modelId;
    state.modelVersion = model.modelVersion;
    state.activeExecutionProvider = cached.provider;
    return buildStatus();
  }

  const { session, provider } = await createInferenceSession(
    model.localPath,
    preferredExecutionProvider,
    strictProvider
  );

  if (state.session && state.session !== session) {
    state.session.release?.();
  }

  state.session = session;
  state.sessionKey = sessionKey;
  state.sessionCache.set(sessionKey, {
    session,
    provider,
  });
  if (state.sessionCache.size > 4) {
    evictOldestCacheEntry(state.sessionCache);
  }

  state.initialized = true;
  state.modelId = model.modelId;
  state.modelVersion = model.modelVersion;
  state.activeExecutionProvider = provider;

  return buildStatus();
}

function createTensorFromPayload(ort, payload) {
  const type = String(payload?.type ?? '').toLowerCase();
  const dims = Array.isArray(payload?.dims) ? payload.dims.map((x) => Number(x)) : null;
  const data = Array.isArray(payload?.data) ? payload.data.map((x) => Number(x)) : null;

  if (!dims || !data || !type) {
    throw new ServiceError('INVALID_ARGUMENT', 'Each feed must include type, dims, and data.');
  }
  if (!dims.every((n) => Number.isInteger(n) && n > 0)) {
    throw new ServiceError('INVALID_ARGUMENT', 'Tensor dims must be positive integers.');
  }

  const expectedSize = dims.reduce((acc, n) => acc * n, 1);
  if (expectedSize !== data.length) {
    throw new ServiceError(
      'INVALID_ARGUMENT',
      `Tensor data size mismatch. expected=${expectedSize} actual=${data.length}`
    );
  }

  switch (type) {
    case 'float32':
      return new ort.Tensor('float32', Float32Array.from(data), dims);
    case 'float64':
      return new ort.Tensor('float64', Float64Array.from(data), dims);
    case 'int32':
      return new ort.Tensor('int32', Int32Array.from(data), dims);
    case 'int8':
      return new ort.Tensor('int8', Int8Array.from(data), dims);
    case 'uint8':
      return new ort.Tensor('uint8', Uint8Array.from(data), dims);
    case 'bool':
      return new ort.Tensor('bool', Uint8Array.from(data.map((value) => (value ? 1 : 0))), dims);
    default:
      throw new ServiceError('INVALID_ARGUMENT', `Unsupported tensor type '${type}'.`);
  }
}

function tensorToPayload(tensor) {
  const data = Array.from(tensor.data ?? []);
  return {
    type: tensor.type,
    dims: tensor.dims,
    data,
  };
}

async function handleInfer(body) {
  if (!state.initialized || !state.session) {
    throw new ServiceError('NOT_INITIALIZED', 'Service is not initialized. Call /v1/init first.');
  }

  const requestId = String(body.requestId ?? '').trim();
  if (!requestId) {
    throw new ServiceError('INVALID_ARGUMENT', 'infer requires requestId.');
  }
  if (!body.feeds || typeof body.feeds !== 'object') {
    throw new ServiceError('INVALID_ARGUMENT', 'infer requires feeds object.');
  }

  const ort = await loadOrtModule();
  const feeds = {};
  for (const [name, payload] of Object.entries(body.feeds)) {
    feeds[name] = createTensorFromPayload(ort, payload);
  }

  const fetches = Array.isArray(body.fetches) ? body.fetches.map((x) => String(x)) : undefined;
  const started = Date.now();
  const results = await state.session.run(feeds, fetches);
  const outputs = {};
  for (const [name, tensor] of Object.entries(results)) {
    outputs[name] = tensorToPayload(tensor);
  }

  return {
    apiVersion: '1',
    requestId,
    outputs,
    latencyMs: Date.now() - started,
    activeExecutionProvider: state.activeExecutionProvider ?? 'cpu',
  };
}

function handleGenerateActions(body) {
  const requestId = String(body.requestId ?? '').trim();
  const prompt = String(body.prompt ?? '').trim();
  if (!requestId) {
    throw new ServiceError('INVALID_ARGUMENT', 'generate-actions requires requestId.');
  }
  if (!prompt) {
    throw new ServiceError('INVALID_ARGUMENT', 'generate-actions requires prompt.');
  }

  const cacheKey = `${state.modelId ?? 'default'}:${normalizePrompt(prompt)}`;
  const cached = getActionPlanCache(cacheKey);
  if (cached) {
    return {
      apiVersion: '1',
      requestId,
      planJson: JSON.stringify(cached),
      plan: cached,
      isValidActionPlan: isValidActionPlan(cached),
      latencyMs: 0,
    };
  }

  const started = Date.now();
  const plan = buildActionPlan(prompt);
  setActionPlanCache(cacheKey, plan);
  return {
    apiVersion: '1',
    requestId,
    planJson: JSON.stringify(plan),
    plan,
    isValidActionPlan: isValidActionPlan(plan),
    latencyMs: Date.now() - started,
  };
}

function buildStatus() {
  return {
    initialized: state.initialized,
    modelId: state.modelId,
    modelVersion: state.modelVersion,
    activeExecutionProvider: state.activeExecutionProvider,
    directmlSupported: state.directmlSupported,
    cache: {
      modelBytesEntries: 0,
      sessionEntries: state.sessionCache.size,
      actionPlanEntries: state.actionPlanCache.size,
      actionPlanCacheHits: state.actionPlanCacheHits,
    },
  };
}

function handleDispose() {
  if (state.session) {
    state.session.release?.();
  }
  state.session = null;
  state.sessionKey = null;
  state.initialized = false;
  state.modelId = null;
  state.modelVersion = null;
  state.activeExecutionProvider = null;
  return {
    apiVersion: '1',
    disposed: true,
  };
}

async function routeRequest(req, res) {
  if (!isLoopback(req)) {
    errorResponse(res, 403, 'UNAUTHORIZED', 'Service only accepts loopback connections.');
    return;
  }

  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
  const pathname = url.pathname;

  if (pathname === '/health' && req.method === 'GET') {
    jsonResponse(res, 200, {
      ok: true,
      service: 'solo-ai-service',
      apiVersion: '1',
    });
    return;
  }

  if (!pathname.startsWith('/v1/')) {
    errorResponse(res, 404, 'INVALID_ARGUMENT', 'Route not found.');
    return;
  }

  try {
    ensureTokenAuthorized(req);
    if (req.method === 'GET' && pathname === '/v1/status') {
      jsonResponse(res, 200, {
        apiVersion: '1',
        status: buildStatus(),
      });
      return;
    }

    if (req.method !== 'POST') {
      errorResponse(res, 405, 'INVALID_ARGUMENT', 'Only POST is supported for this route.');
      return;
    }

    const body = await readRequestJson(req);
    if (pathname === '/v1/init') {
      const status = await handleInit(body);
      jsonResponse(res, 200, { apiVersion: '1', status });
      return;
    }

    if (pathname === '/v1/infer') {
      const response = await handleInfer(body);
      jsonResponse(res, 200, response);
      return;
    }

    if (pathname === '/v1/generate-actions') {
      const response = handleGenerateActions(body);
      jsonResponse(res, 200, response);
      return;
    }

    if (pathname === '/v1/dispose') {
      const response = handleDispose();
      jsonResponse(res, 200, response);
      return;
    }

    errorResponse(res, 404, 'INVALID_ARGUMENT', 'Route not found.');
  } catch (error) {
    const serviceError =
      error instanceof ServiceError
        ? error
        : new ServiceError(
            'INTERNAL_ERROR',
            error instanceof Error ? error.message : 'Unexpected service error.',
            error
          );

    const statusCode =
      serviceError.code === 'UNAUTHORIZED'
        ? 401
        : serviceError.code === 'INVALID_ARGUMENT'
          ? 400
          : serviceError.code === 'NOT_INITIALIZED'
            ? 409
            : serviceError.code === 'MODEL_NOT_FOUND'
              ? 404
              : serviceError.code === 'TIMEOUT'
                ? 408
                : 500;

    errorResponse(res, statusCode, serviceError.code, serviceError.message);
  }
}

async function bootstrap() {
  await ensureToken();
  const connectionDir = path.dirname(TOKEN_FILE);
  await mkdir(connectionDir, { recursive: true });
  const connectionFile = path.join(connectionDir, 'connection.json');
  await writeFile(
    connectionFile,
    JSON.stringify(
      {
        host: HOST,
        port: PORT,
        tokenFile: TOKEN_FILE,
      },
      null,
      2
    ),
    'utf8'
  );

  const server = http.createServer((req, res) => {
    void routeRequest(req, res);
  });

  server.listen(PORT, HOST, () => {
    process.stderr.write(
      `[solo-ai-service] listening on http://${HOST}:${PORT} (token file: ${TOKEN_FILE})\n`
    );
  });
}

void bootstrap();
