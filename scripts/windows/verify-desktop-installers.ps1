param(
  [Parameter(Mandatory = $true)]
  [string]$BundleDirectory
)

$ErrorActionPreference = 'Stop'

$resolvedBundle = (Resolve-Path $BundleDirectory).Path
$msi = Get-ChildItem -Path (Join-Path $resolvedBundle 'msi') -Filter '*.msi' -File | Select-Object -First 1
$nsis = Get-ChildItem -Path (Join-Path $resolvedBundle 'nsis') -Filter '*-setup.exe' -File | Select-Object -First 1

if (-not $msi) { throw "No se encontró el instalador MSI en $resolvedBundle\msi." }
if (-not $nsis) { throw "No se encontró el instalador NSIS (*-setup.exe) en $resolvedBundle\nsis." }

$artifacts = @($msi, $nsis)
$manifest = foreach ($artifact in $artifacts) {
  $hash = (Get-FileHash -Path $artifact.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
  "$hash  $($artifact.Name)"
}
$manifestPath = Join-Path $resolvedBundle 'SHA256SUMS.txt'
$manifest | Set-Content -Path $manifestPath -Encoding utf8

Write-Host "Artefactos encontrados y hash SHA-256 calculado:" -ForegroundColor Green
$manifest | ForEach-Object { Write-Host "  $_" }

# NSIS: install into a disposable directory, confirm the app executable, then uninstall.
$nsisInstallDir = Join-Path $env:RUNNER_TEMP 'zy-crak-nsis-smoke'
if (Test-Path $nsisInstallDir) { Remove-Item -Path $nsisInstallDir -Recurse -Force }
$nsisResult = Start-Process -FilePath $nsis.FullName -ArgumentList @('/S', "/D=$nsisInstallDir") -Wait -PassThru
if ($nsisResult.ExitCode -ne 0) { throw "El instalador NSIS terminó con código $($nsisResult.ExitCode)." }

$appExe = Get-ChildItem -Path $nsisInstallDir -Filter '*.exe' -File -Recurse |
  Where-Object { $_.Name -notmatch '^uninstall(\.exe)?$' } | Select-Object -First 1
if (-not $appExe) { throw "NSIS no dejó el ejecutable de ZY GAMES CRAK en $nsisInstallDir." }

$nsisUninstaller = Get-ChildItem -Path $nsisInstallDir -Filter '*uninstall*.exe' -File -Recurse | Select-Object -First 1
if (-not $nsisUninstaller) { throw 'No se encontró el desinstalador NSIS.' }
$nsisUninstallResult = Start-Process -FilePath $nsisUninstaller.FullName -ArgumentList '/S' -Wait -PassThru
if ($nsisUninstallResult.ExitCode -ne 0) { throw "La desinstalación NSIS terminó con código $($nsisUninstallResult.ExitCode)." }
if (Test-Path $nsisInstallDir) { Remove-Item -Path $nsisInstallDir -Recurse -Force -ErrorAction SilentlyContinue }

# MSI: install quietly, locate its Windows uninstall registration, then uninstall by product code.
& msiexec.exe /i $msi.FullName /qn /norestart
$msiInstallExitCode = $LASTEXITCODE
if ($msiInstallExitCode -notin @(0, 3010)) { throw "La instalación MSI terminó con código $msiInstallExitCode." }

$uninstallRegistryPaths = @(
  'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
  'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
$installedEntry = Get-ItemProperty -Path $uninstallRegistryPaths -ErrorAction SilentlyContinue |
  Where-Object { $_.DisplayName -like '*ZY GAMES CRAK*' } | Select-Object -First 1
if (-not $installedEntry) { throw 'MSI finalizó, pero la aplicación no apareció en el registro de desinstalación de Windows.' }

$productCodeMatch = [regex]::Match([string]$installedEntry.UninstallString, '\{[0-9A-Fa-f-]{36}\}')
if (-not $productCodeMatch.Success) {
  $productCodeMatch = [regex]::Match([string]$installedEntry.PSChildName, '^\{[0-9A-Fa-f-]{36}\}$')
}
if (-not $productCodeMatch.Success) { throw 'No se pudo determinar el ProductCode MSI para completar la desinstalación.' }

& msiexec.exe /x $productCodeMatch.Value /qn /norestart
$msiUninstallExitCode = $LASTEXITCODE
if ($msiUninstallExitCode -notin @(0, 3010)) { throw "La desinstalación MSI terminó con código $msiUninstallExitCode." }

Write-Host 'Prueba de instalación y desinstalación MSI/NSIS completada correctamente.' -ForegroundColor Green
