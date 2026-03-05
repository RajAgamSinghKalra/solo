# Windows AI Service (DirectML Optional)

Local-only Node.js sidecar for Windows AI inference.

## Security

- Binds to `127.0.0.1` only.
- Requires `X-Solo-AI-Token` on all `/v1/*` routes.
- Token can be injected via `SOLO_AI_TOKEN` or auto-generated into token file.

## Endpoints

- `GET /health`
- `GET /v1/status`
- `POST /v1/init`
- `POST /v1/infer`
- `POST /v1/generate-actions`
- `POST /v1/dispose`

## Local dev

```powershell
cd apps/windows-ai-service
pnpm install
pnpm start
```

## Example request

```powershell
$token = Get-Content "$env:USERPROFILE\AppData\Local\SoloConsole\windows-ai-service\token" -Raw
Invoke-RestMethod -Method Get -Uri "http://127.0.0.1:4789/v1/status" -Headers @{ "X-Solo-AI-Token" = $token.Trim() }
```

## Packaging

```powershell
pnpm package:windows
```

Generates:

- `apps/windows-ai-service/dist/windows-ai-service-package.zip`
