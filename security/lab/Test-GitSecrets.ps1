$ErrorActionPreference = "Stop"
$repoPath = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$evidencePath = Join-Path $repoPath "security\evidence"
New-Item -ItemType Directory -Path $evidencePath -Force | Out-Null
$reportPath = Join-Path $evidencePath "gitleaks-full-history.json"
$consolePath = Join-Path $evidencePath "gitleaks-console.txt"

$previousErrorActionPreference = $ErrorActionPreference
$ErrorActionPreference = "Continue"
docker run --rm `
    -v "${repoPath}:/repo" `
    -e GIT_CONFIG_COUNT=1 `
    -e GIT_CONFIG_KEY_0=safe.directory `
    -e GIT_CONFIG_VALUE_0=/repo `
    zricethezav/gitleaks:latest `
    git --log-opts=--all --redact --report-format=json --report-path=/repo/security/evidence/gitleaks-full-history.json /repo 2>&1 |
    Tee-Object -FilePath $consolePath
$dockerExitCode = $LASTEXITCODE
$ErrorActionPreference = $previousErrorActionPreference

if ($dockerExitCode -gt 1) {
    throw "Gitleaks failed with exit code $dockerExitCode. See $consolePath"
}
if ($dockerExitCode -eq 1) {
    Write-Warning "Gitleaks found at least one possible secret. Report is redacted; do not paste secret values. Review privately and rotate any real credential."
} else {
    Write-Host "Gitleaks reports no findings. Output saved to $consolePath"
}
