# ZY CRAK SERVER — Inicio en Windows 10 LAN
$RootDir = Resolve-Path "$PSScriptRoot\..\.."
$PidFile = Join-Path $RootDir "zy-crak-data\zy-crak-server.pid"

Set-Location $RootDir
New-Item -ItemType Directory -Force -Path (Join-Path $RootDir "zy-crak-data") | Out-Null

$env:NODE_ENV = "production"
$env:PORT = "3000"

$proc = Start-Process -FilePath "npx" -ArgumentList "tsx", "server.ts" -WorkingDirectory $RootDir -PassThru -WindowStyle Hidden
$proc.Id | Out-File -FilePath $PidFile -Encoding ascii

Write-Host "[ZY CRAK SERVER] Iniciado con PID $($proc.Id) en puerto 3000 (Red LAN)." -ForegroundColor Green
