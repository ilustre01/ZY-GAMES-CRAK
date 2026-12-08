# ZY CRAK SERVER — Verificación de salud local
param(
  [string]$Url = "http://localhost:3000/api/health"
)

try {
  $res = Invoke-RestMethod -Uri $Url -Method Get -TimeoutSec 5
  Write-Host "[ZY CRAK HEALTH] Estado: $($res.status) | Servicio: $($res.service) | OfflineReady: $($res.offlineReady) | Uptime: $($res.uptimeSeconds)s" -ForegroundColor Green
  exit 0
} catch {
  Write-Error "[ZY CRAK HEALTH] Error al contactar $Url : $_"
  exit 1
}
