# ZY GAMES CRAK — Restauración desde copia de seguridad
param(
  [Parameter(Mandatory=$true)]
  [string]$ArchivePath
)

if (-not (Test-Path $ArchivePath)) {
  Write-Error "Archivo de copia de seguridad no encontrado: $ArchivePath"
  exit 1
}

$RootDir = Resolve-Path "$PSScriptRoot\..\.."
$DataDir = Join-Path $RootDir "zy-crak-data"

& "$PSScriptRoot\stop.ps1"
Expand-Archive -Path $ArchivePath -DestinationPath $DataDir -Force
& "$PSScriptRoot\start.ps1"

Write-Host "[ZY CRAK RESTORE] Base de datos restaurada y servidor reiniciado." -ForegroundColor Green
