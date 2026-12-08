# ZY CRAK SERVER — Inicio robusto en Windows 10/11
param(
  [int]$Port = 3000,
  [int]$StartupTimeoutSec = 20
)

$ErrorActionPreference = 'Stop'
$RootDir = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$DataDir = Join-Path $RootDir 'zy-crak-data'
$PidFile = Join-Path $DataDir 'zy-crak-server.pid'
$StdoutLog = Join-Path $DataDir 'server.stdout.log'
$StderrLog = Join-Path $DataDir 'server.stderr.log'
$HealthUrl = "http://127.0.0.1:$Port/api/health"
$NodeCommand = Get-Command node -ErrorAction SilentlyContinue

if (-not $NodeCommand) {
  throw 'No se encontró Node.js. Instala Node.js 22 LTS o superior y vuelve a intentarlo.'
}
$NodeExe = $NodeCommand.Source
$NodeMajor = [int](& $NodeExe -p "Number(process.versions.node.split('.')[0])")
if ($NodeMajor -lt 22) {
  throw "ZY CRAK SERVER necesita Node.js 22 o superior. Versión detectada: $(& $NodeExe --version)"
}

$TsxCli = Join-Path $RootDir 'node_modules\tsx\dist\cli.mjs'
$ServerFile = Join-Path $RootDir 'server.ts'
if (-not (Test-Path $TsxCli) -or -not (Test-Path $ServerFile)) {
  throw 'Faltan dependencias del servidor. Ejecuta primero .\scripts\windows\install.ps1.'
}

New-Item -ItemType Directory -Force -Path $DataDir | Out-Null

try {
  $health = Invoke-RestMethod -Uri $HealthUrl -Method Get -TimeoutSec 2
  if ($health.status -eq 'ok' -and $health.service -eq 'ZY CRAK SERVER') {
    Write-Host "[ZY CRAK SERVER] Ya estaba activo en el puerto $Port." -ForegroundColor Green
    exit 0
  }
} catch {
  # If the port responds with another service, do not start a second server.
}

$tcp = [System.Net.Sockets.TcpClient]::new()
try {
  $tcp.Connect('127.0.0.1', $Port)
  throw "El puerto $Port está ocupado por otro proceso. No se inició ZY CRAK SERVER."
} catch {
  if ($_.Exception.Message -like 'El puerto *') { throw }
} finally {
  $tcp.Dispose()
}

$env:NODE_ENV = 'production'
$env:PORT = [string]$Port

if (Test-Path $StdoutLog) { Remove-Item $StdoutLog -Force }
if (Test-Path $StderrLog) { Remove-Item $StderrLog -Force }

$Arguments = '"{0}" "{1}"' -f $TsxCli, $ServerFile
$Process = Start-Process -FilePath $NodeExe -ArgumentList $Arguments -WorkingDirectory $RootDir -PassThru -WindowStyle Hidden -RedirectStandardOutput $StdoutLog -RedirectStandardError $StderrLog

for ($attempt = 0; $attempt -lt ($StartupTimeoutSec * 4); $attempt++) {
  Start-Sleep -Milliseconds 250
  $Process.Refresh()

  if ($Process.HasExited) {
    $stdout = if (Test-Path $StdoutLog) { Get-Content $StdoutLog -Raw } else { '' }
    $stderr = if (Test-Path $StderrLog) { Get-Content $StderrLog -Raw } else { '' }
    throw ("ZY CRAK SERVER se cerró durante el arranque. Salida: " + $stdout + [Environment]::NewLine + $stderr)
  }

  try {
    $health = Invoke-RestMethod -Uri $HealthUrl -Method Get -TimeoutSec 2
    if ($health.status -eq 'ok' -and $health.service -eq 'ZY CRAK SERVER') {
      $Process.Id | Out-File -FilePath $PidFile -Encoding ascii
      Write-Host "[ZY CRAK SERVER] Iniciado correctamente (PID $($Process.Id)) en $HealthUrl." -ForegroundColor Green
      exit 0
    }
  } catch {
    # Keep waiting while the database and HTTP listener initialize.
  }
}

Stop-Process -Id $Process.Id -Force -ErrorAction SilentlyContinue
throw "ZY CRAK SERVER no respondió en $StartupTimeoutSec segundos. Revisa $StdoutLog y $StderrLog."
