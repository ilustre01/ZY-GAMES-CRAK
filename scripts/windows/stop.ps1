# ZY CRAK SERVER — Detener nodo maestro
$RootDir = Resolve-Path "$PSScriptRoot\..\.."
$PidFile = Join-Path $RootDir "zy-crak-data\zy-crak-server.pid"

if (Test-Path $PidFile) {
  $serverPid = Get-Content $PidFile | Select-Object -First 1
  if ($serverPid) {
    Stop-Process -Id ([int]$serverPid) -Force -ErrorAction SilentlyContinue
    Write-Host "[ZY CRAK SERVER] Proceso $serverPid detenido." -ForegroundColor Yellow
  }
  Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
} else {
  Write-Host "[ZY CRAK SERVER] No se encontró PID activo."
}
