# Start local Spring Boot server
param(
    [string]$JavaHome = $env:JAVA_HOME
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot

$resolvedJdk = & "$PSScriptRoot\setup-local.ps1" -JavaHome $JavaHome
$env:JAVA_HOME = $resolvedJdk
$env:MAVEN_HOME = Join-Path $projectRoot ".tools\maven"
$env:Path = "$env:JAVA_HOME\bin;$env:MAVEN_HOME\bin;" + $env:Path
$env:SPRING_PROFILES_ACTIVE = "local"

Set-Location $projectRoot
Write-Host ""
Write-Host "Starting Spring Boot (profile=local) ..."
Write-Host "Open: http://localhost:8080"
Write-Host "Stop: Ctrl+C"
Write-Host ""

& "$env:MAVEN_HOME\bin\mvn.cmd" spring-boot:run "-Dspring-boot.run.profiles=local"
