# ZY CRAK SERVER — Comprobación de salud y primer administrador
param(
  [string]$BaseUrl = 'http://127.0.0.1:3000'
)

$ErrorActionPreference = 'Stop'
$BaseUrl = $BaseUrl.TrimEnd('/')

try {
  $health = Invoke-RestMethod -Uri "$BaseUrl/api/health" -Method Get -TimeoutSec 5
  if ($health.status -ne 'ok' -or $health.service -ne 'ZY CRAK SERVER') {
    throw "La dirección respondió, pero no corresponde a ZY CRAK SERVER: $($health | ConvertTo-Json -Compress)"
  }

  $bootstrap = Invoke-RestMethod -Uri "$BaseUrl/api/auth/bootstrap-status" -Method Get -TimeoutSec 5

  Write-Host "[ZY CRAK HEALTH] SERVIDOR ACTIVO | $($health.service) | Uptime: $($health.uptimeSeconds)s" -ForegroundColor Green
  if ($bootstrap.adminClaimed) {
    Write-Host '[ZY CRAK AUTH] El Administrador Maestro ya existe. Inicia sesión con esa cuenta.' -ForegroundColor Yellow
  } else {
    Write-Host '[ZY CRAK AUTH] Primer inicio confirmado. La pantalla debe mostrar Reclamar Admin.' -ForegroundColor Green
  }
  exit 0
} catch {
  Write-Error "[ZY CRAK HEALTH] No se pudo verificar el servidor o su endpoint de primer administrador en $BaseUrl : $($_.Exception.Message)"
  exit 1
}
