param(
  [string]$OutputDir = "$(Split-Path -Parent $PSScriptRoot)\dist",
  [string]$PackageName = "windows-ai-service-package.zip"
)

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$StagingDir = Join-Path $OutputDir "windows-ai-service-package"
$ZipPath = Join-Path $OutputDir $PackageName

if (Test-Path $StagingDir) {
  Remove-Item -Recurse -Force $StagingDir
}
New-Item -ItemType Directory -Path $StagingDir -Force | Out-Null

New-Item -ItemType Directory -Path "$StagingDir\src" -Force | Out-Null
New-Item -ItemType Directory -Path "$StagingDir\install" -Force | Out-Null

Copy-Item "$ProjectRoot\package.json" "$StagingDir\package.json" -Force
Copy-Item "$ProjectRoot\src\server.js" "$StagingDir\src\server.js" -Force
Copy-Item "$ProjectRoot\.env.example" "$StagingDir\.env.example" -Force
Copy-Item "$ProjectRoot\README.md" "$StagingDir\README.md" -Force
Copy-Item "$ProjectRoot\install\install-windows-ai-service.ps1" "$StagingDir\install\install-windows-ai-service.ps1" -Force

if (Test-Path $ZipPath) {
  Remove-Item -Force $ZipPath
}
Compress-Archive -Path "$StagingDir\*" -DestinationPath $ZipPath -Force

Write-Host "Created install package: $ZipPath"

