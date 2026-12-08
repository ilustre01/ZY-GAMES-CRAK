# ZY GAMES CRAK — Copia de seguridad local (SQLite + Manifiestos)
param(
  [string]$BackupDest = "$PSScriptRoot\..\..\zy-crak-data\backups"
)

$RootDir = Resolve-Path "$PSScriptRoot\..\.."
$DataDir = Join-Path $RootDir "zy-crak-data"
New-Item -ItemType Directory -Force -Path $BackupDest | Out-Null

$Timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$ArchivePath = Join-Path $BackupDest "zy-crak-full-backup-$Timestamp.zip"

Compress-Archive -Path "$DataDir\zy-crak.sqlite*" -DestinationPath $ArchivePath -Force
$Hash = (Get-FileHash -Path $ArchivePath -Algorithm SHA256).Hash

Write-Host "[ZY CRAK BACKUP] Copia creada: $ArchivePath" -ForegroundColor Green
Write-Host "[ZY CRAK BACKUP] SHA-256: $Hash"
