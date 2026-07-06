# Local dev environment setup (JDK 17 + Maven)
param(
    [string]$JavaHome = $env:JAVA_HOME,
    [switch]$SkipCertImport
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$toolsDir = Join-Path $projectRoot ".tools"
$jdkDir = Join-Path $toolsDir "jdk-17"
$mavenDir = Join-Path $toolsDir "maven"

function Test-JavaHome {
    param([string]$Path)
    if (-not $Path) { return $false }
    $javaExe = Join-Path $Path "bin\java.exe"
    if (-not (Test-Path $javaExe)) { return $false }
    try {
        $version = & $javaExe -version 2>&1 | Out-String
        return $version -match 'version "1[7-9]|version "[2-9]'
    } catch {
        return $false
    }
}

function Find-SystemJdk {
    $candidates = @(
        $env:JAVA_HOME,
        "C:\Program Files\Microsoft\jdk-17*",
        "C:\Program Files\Java\jdk-17*",
        "C:\Program Files\Eclipse Adoptium\jdk-17*",
        "C:\Program Files\Temurin\jdk-17*"
    )
    foreach ($path in $candidates) {
        if (-not $path) { continue }
        $resolved = Get-Item $path -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($resolved -and (Test-JavaHome $resolved.FullName)) {
            return $resolved.FullName
        }
    }
    return $null
}

function Install-PortableJdk {
    Write-Host "JDK 17 not found. Downloading to .tools/jdk-17 ..."
    New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null

    $zipPath = Join-Path $toolsDir "jdk-17.zip"
    $extractDir = Join-Path $toolsDir "jdk-extract"
    $apiUrl = "https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse?project=jdk"

    if (Test-Path $extractDir) {
        Remove-Item -Recurse -Force $extractDir
    }

    Write-Host "Downloading Eclipse Temurin JDK 17 ..."
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $apiUrl -OutFile $zipPath -UseBasicParsing

    Write-Host "Extracting ..."
    Expand-Archive -Path $zipPath -DestinationPath $extractDir -Force
    Remove-Item $zipPath -Force

    $jdkRoot = Get-ChildItem $extractDir -Directory | Select-Object -First 1
    if (-not $jdkRoot) {
        throw "JDK extraction failed."
    }

    if (Test-Path $jdkDir) {
        Remove-Item -Recurse -Force $jdkDir
    }
    Move-Item $jdkRoot.FullName $jdkDir
    Remove-Item -Recurse -Force $extractDir

    return $jdkDir
}

function Install-PortableMaven {
    if (Test-Path (Join-Path $mavenDir "bin\mvn.cmd")) {
        return $mavenDir
    }

    Write-Host "Downloading Maven to .tools/maven ..."
    New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null

    $zipPath = Join-Path $toolsDir "apache-maven-3.9.9-bin.zip"
    $mavenUrl = "https://archive.apache.org/dist/maven/maven-3/3.9.9/binaries/apache-maven-3.9.9-bin.zip"

    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $mavenUrl -OutFile $zipPath -UseBasicParsing

    Expand-Archive -Path $zipPath -DestinationPath $toolsDir -Force
    Remove-Item $zipPath -Force

    $extracted = Join-Path $toolsDir "apache-maven-3.9.9"
    if (Test-Path $mavenDir) {
        Remove-Item -Recurse -Force $mavenDir
    }
    Move-Item $extracted $mavenDir

    return $mavenDir
}

if (Test-JavaHome $JavaHome) {
    $resolvedJdk = $JavaHome
} else {
    $resolvedJdk = Find-SystemJdk
}

if (-not $resolvedJdk) {
    if (Test-JavaHome $jdkDir) {
        $resolvedJdk = $jdkDir
    } else {
        $resolvedJdk = Install-PortableJdk
    }
}

$resolvedMaven = Install-PortableMaven

$env:JAVA_HOME = $resolvedJdk
$env:MAVEN_HOME = $resolvedMaven
$env:Path = "$resolvedJdk\bin;$resolvedMaven\bin;" + $env:Path

if (-not $SkipCertImport) {
    & "$PSScriptRoot\import-windows-certs.ps1" -JavaHome $resolvedJdk
}

Write-Host ""
Write-Host "=== Local environment ready ==="
Write-Host "JAVA_HOME = $env:JAVA_HOME"
Write-Host "MAVEN_HOME = $env:MAVEN_HOME"
& "$env:JAVA_HOME\bin\java.exe" -version
Write-Host ""
Write-Host "Run: .\scripts\run-local.ps1"
Write-Host "URL: http://localhost:8080"

return $env:JAVA_HOME
