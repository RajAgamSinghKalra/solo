param(
  [string]$InstallDir = "$env:LOCALAPPDATA\SoloConsole\windows-ai-service",
  [string]$Port = "4789",
  [string]$Token = ""
)

$ErrorActionPreference = "Stop"

$SourceRoot = Split-Path -Parent $PSScriptRoot
$TokenValue = $Token

if ([string]::IsNullOrWhiteSpace($TokenValue)) {
  $bytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $TokenValue = -join ($bytes | ForEach-Object { $_.ToString("x2") })
}

Write-Host "Installing Windows AI service to $InstallDir"
New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
New-Item -ItemType Directory -Path "$InstallDir\src" -Force | Out-Null

Copy-Item -Path "$SourceRoot\package.json" -Destination "$InstallDir\package.json" -Force
Copy-Item -Path "$SourceRoot\src\server.js" -Destination "$InstallDir\src\server.js" -Force
Copy-Item -Path "$SourceRoot\.env.example" -Destination "$InstallDir\.env.example" -Force

$tokenFile = "$InstallDir\token"
Set-Content -Path $tokenFile -Value $TokenValue -NoNewline -Encoding utf8

$envFile = @"
SOLO_AI_HOST=127.0.0.1
SOLO_AI_PORT=$Port
SOLO_AI_TOKEN_FILE=$tokenFile
"@
Set-Content -Path "$InstallDir\.env" -Value $envFile -Encoding utf8

$startScript = @"
`$ErrorActionPreference = 'Stop'
Set-Location '$InstallDir'
if (-not (Test-Path '.\node_modules')) {
  if (Get-Command pnpm -ErrorAction SilentlyContinue) {
    pnpm install --prod
  } else {
    npm install --omit=dev
  }
}
`$token = (Get-Content '$tokenFile' -Raw).Trim()
`$env:SOLO_AI_TOKEN = `$token
`$env:SOLO_AI_PORT = '$Port'
node .\src\server.js
"@
Set-Content -Path "$InstallDir\Start-WindowsAiService.ps1" -Value $startScript -Encoding utf8

$readme = @"
Solo Windows AI Service
=======================

1. Open PowerShell.
2. Run:
   powershell -ExecutionPolicy Bypass -File '$InstallDir\Start-WindowsAiService.ps1'

Connection:
- URL: http://127.0.0.1:$Port
- Token file: $tokenFile
"@
Set-Content -Path "$InstallDir\README.txt" -Value $readme -Encoding utf8

Write-Host "Install complete."
Write-Host "Start command:"
Write-Host "  powershell -ExecutionPolicy Bypass -File `"$InstallDir\Start-WindowsAiService.ps1`""
Write-Host "Token file: $tokenFile"
