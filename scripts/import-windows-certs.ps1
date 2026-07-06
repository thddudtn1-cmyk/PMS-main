# Sync Windows root certificates into Java truststore (cacerts)
param(
    [string]$JavaHome = $env:JAVA_HOME
)

$ErrorActionPreference = "Stop"

if (-not $JavaHome -or -not (Test-Path "$JavaHome\bin\keytool.exe")) {
    throw "Valid JAVA_HOME required. Run setup-local.ps1 first."
}

$cacerts = Join-Path $JavaHome "lib\security\cacerts"
$keytool = Join-Path $JavaHome "bin\keytool.exe"
$storepass = "changeit"
$imported = 0
$skipped = 0

Write-Host "Importing Windows root certificates into Java truststore..."
Write-Host "JAVA_HOME = $JavaHome"

$roots = Get-ChildItem Cert:\LocalMachine\Root
foreach ($cert in $roots) {
    $alias = "win-root-$($cert.Thumbprint)"
    $tempFile = [IO.Path]::GetTempFileName()
    try {
        Export-Certificate -Cert $cert -FilePath $tempFile -Force | Out-Null
        $output = & $keytool -import -noprompt -alias $alias -file $tempFile -keystore $cacerts -storepass $storepass 2>&1
        if ($LASTEXITCODE -eq 0) {
            $imported++
        } elseif ($output -match "already exists") {
            $skipped++
        }
    } catch {
        # skip invalid certs
    } finally {
        Remove-Item $tempFile -Force -ErrorAction SilentlyContinue
    }
}

Write-Host "Done. imported=$imported skipped=$skipped"
