# ZY CRAK SERVER INSTALLER — Windows 10 LAN Setup
param(
  [string]$InstallDir = "$PSScriptRoot\..\..",
  [int]$Port = 3000
)

Write-Host "=== INSTALADOR OFICIAL ZY GAMES CRAK ===" -ForegroundColor Green
Set-Location $InstallDir

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js 22.12+ es requerido. Instala Node.js LTS antes de continuar."
  exit 1
}

$nodeVersionText = (& node -p "process.versions.node").Trim()
try {
  $nodeVersion = [version]$nodeVersionText
} catch {
  Write-Error "No se pudo identificar la versión de Node.js: $nodeVersionText"
  exit 1
}
if ($nodeVersion -lt [version]"22.12.0") {
  Write-Error "ZY GAMES CRAK requiere Node.js 22.12 o superior. Versión detectada: $nodeVersionText"
  exit 1
}

if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  Write-Warning "Se creó .env desde .env.example. Configura ZY_CRAK_ADMIN_PASSCODE y ZY_CRAK_JWT_SECRET antes de exponer el servidor a la LAN."
}

Write-Host "[1/4] Instalando dependencias de ZY CRAK SERVER..."
npm install

Write-Host "[2/4] Compilando interfaz web ZY GAMES CRAK..."
npm run build

Write-Host "[3/4] Abriendo regla de Firewall LAN local (Puerto $Port TCP) sin exponer a Internet..."
New-NetFirewallRule -DisplayName "ZY GAMES CRAK LAN Server" -Direction Inbound -LocalPort $Port -Protocol TCP -Action Allow -Profile Private -ErrorAction SilentlyContinue | Out-Null

Write-Host "[4/4] Instalación completada. Ejecuta .\scripts\windows\start.ps1 para iniciar el nodo maestro." -ForegroundColor Green
