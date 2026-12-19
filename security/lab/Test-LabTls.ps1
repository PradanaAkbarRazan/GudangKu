param(
    [string]$Target = "192.168.90.10"
)

$ErrorActionPreference = "Stop"
$evidenceDir = Join-Path (Get-Location) "security\evidence"
New-Item -ItemType Directory -Path $evidenceDir -Force | Out-Null
$outputFile = Join-Path $evidenceDir "tls-actual.txt"

$probe = @'
apk add --no-cache curl openssl >/dev/null || exit 2
echo '=== HTTP redirect ==='
curl --resolve "localhost:80:${TARGET}" -sS -I --max-time 8 "http://localhost/" || true
echo '=== HTTPS headers (lab CA intentionally not trusted) ==='
curl --resolve "localhost:443:${TARGET}" -k -sS -I --max-time 8 "https://localhost/" || true
echo '=== TLS 1.2 (expected: handshake succeeds) ==='
openssl s_client -connect "${TARGET}:443" -servername localhost -tls1_2 -brief </dev/null 2>&1 || true
echo '=== TLS 1.3 (expected: handshake succeeds) ==='
openssl s_client -connect "${TARGET}:443" -servername localhost -tls1_3 -brief </dev/null 2>&1 || true
echo '=== TLS 1.1 (expected: handshake fails) ==='
openssl s_client -connect "${TARGET}:443" -servername localhost -tls1_1 -brief </dev/null 2>&1 || true
'@

docker run --rm --network bridge -e "TARGET=$Target" node:24-alpine sh -c $probe 2>&1 |
    Tee-Object -FilePath $outputFile

if ($LASTEXITCODE -ne 0) {
    throw "Docker TLS probe failed with exit code $LASTEXITCODE. See $outputFile"
}
Write-Host "TLS probe output saved to $outputFile"
