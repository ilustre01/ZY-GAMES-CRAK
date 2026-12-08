# ZY GAMES CRAK — Desinstalador limpio de servicio y firewall
& "$PSScriptRoot\stop.ps1"
Remove-NetFirewallRule -DisplayName "ZY GAMES CRAK LAN Server" -ErrorAction SilentlyContinue
Write-Host "[ZY GAMES CRAK] Regla de firewall y proceso detenidos. Tus datos permanecen en zy-crak-data por seguridad." -ForegroundColor Yellow
