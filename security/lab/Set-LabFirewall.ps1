# Run once from an elevated PowerShell only on the lab host.
$ErrorActionPreference = "Stop"
$blockName = "GudangKu KKS - block internal services"
$webName = "GudangKu KKS - allow demo web"

Get-NetFirewallRule -DisplayName $blockName, $webName -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName $blockName -Direction Inbound -Action Block -Protocol TCP -LocalPort 3000,5432 -Profile Any | Out-Null
New-NetFirewallRule -DisplayName $webName -Direction Inbound -Action Allow -Protocol TCP -LocalPort 80,443 -Profile Private | Out-Null
Get-NetFirewallRule -DisplayName $blockName, $webName |
  Get-NetFirewallPortFilter |
  Select-Object LocalPort, Protocol
Write-Output "Created scoped lab firewall rules. Verify reachability from a second laptop with nmap."
