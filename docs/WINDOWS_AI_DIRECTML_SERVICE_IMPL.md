# Windows DirectML Service Implementation (Prompt 9.2)

## Implemented

Service app:

- `apps/windows-ai-service/package.json`
- `apps/windows-ai-service/src/server.js`
- `apps/windows-ai-service/.env.example`
- `apps/windows-ai-service/install/install-windows-ai-service.ps1`
- `apps/windows-ai-service/install/create-install-package.ps1`
- `apps/windows-ai-service/README.md`

Web runtime client:

- `apps/web/src/lib/ai/windowsAiRuntime.ts`
- `apps/web/src/vite-env.d.ts` (added `VITE_WINDOWS_AI_BASE_URL`, `VITE_WINDOWS_AI_TOKEN`)

## Security

- Service binds to `127.0.0.1` only.
- Loopback origin check enforced per request.
- Token auth required on all `/v1/*` routes:
  - header: `X-Solo-AI-Token`
- Token source:
  - `SOLO_AI_TOKEN` env var, or
  - auto-generated token file in `%LOCALAPPDATA%\SoloConsole\windows-ai-service\token`

## API Routes

- `GET /health`
- `GET /v1/status`
- `POST /v1/init`
- `POST /v1/infer`
- `POST /v1/generate-actions`
- `POST /v1/dispose`

## DirectML runtime path

- `POST /v1/init` attempts ONNX Runtime provider selection:
  - `auto` -> `directml` then `cpu`
  - `directml` -> optional strict failure mode
  - `cpu` -> CPU only
- Uses `onnxruntime-node` for local inference sessions.
- If ORT package is missing, service still starts; init returns `MODEL_LOAD_FAILED` with install guidance.

## Caching

- Session cache (model/version/provider key).
- Action plan LRU cache (`/v1/generate-actions`) with hit counter.

## Installation package

Package artifact:

- `apps/windows-ai-service/dist/windows-ai-service-package.zip`

Create with:

```powershell
pnpm package:windows-ai
```

Install from source tree:

```powershell
powershell -ExecutionPolicy Bypass -File .\apps\windows-ai-service\install\install-windows-ai-service.ps1
```

## Web app connection

Set env variables for web app runtime:

```dotenv
VITE_WINDOWS_AI_BASE_URL=http://127.0.0.1:4789
VITE_WINDOWS_AI_TOKEN=<token-from-token-file>
```

Then use `apps/web/src/lib/ai/windowsAiRuntime.ts` to call:

- `probeWindowsAiService()`
- `initializeWindowsAiRuntime(...)`
- `runWindowsAiInference(...)`
- `runWindowsJsonActionInference(...)`
