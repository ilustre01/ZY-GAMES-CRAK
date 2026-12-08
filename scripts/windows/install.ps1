# ZY CRAK SERVER INSTALLER — Windows 10 LAN Setup
param(
  [string]$InstallDir = "$PSScriptRoot\..\..",
  [int]$Port = 3000
)

Write-Host "=== INSTALADOR OFICIAL ZY GAMES CRAK ===" -ForegroundColor Green
Set-Location $InstallDir

$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCommand) {
  Write-Error "Node.js 22+ es requerido. Instala Node.js LTS antes de continuar."
  exit 1
}
$nodeMajor = [int](& $nodeCommand.Source -p "Number(process.versions.node.split('.')[0])")
if ($nodeMajor -lt 22) {
  Write-Error "ZY CRAK SERVER necesita Node.js 22 o superior."
  exit 1
}

Write-Host "[1/4] Instalando dependencias de ZY CRAK SERVER..."
npm install

Write-Host "[2/4] Compilando interfaz web ZY GAMES CRAK..."
npm run build

Write-Host "[3/4] Abriendo regla de Firewall LAN local (Puerto $Port TCP) sin exponer a Internet..."
New-NetFirewallRule -DisplayName "ZY GAMES CRAK LAN Server" -Direction Inbound -LocalPort $Port -Protocol TCP -Action Allow -Profile Private -ErrorAction SilentlyContinue | Out-Null

Write-Host "[4/4] Instalación completada. Ejecuta .\scripts\windows\start.ps1 para iniciar el nodo maestro." -ForegroundColor Green
