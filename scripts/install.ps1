#Requires -Version 5.1
# Builds Veintap and installs it for this user, on Windows itself. Run it with:
#   powershell -ExecutionPolicy Bypass -File scripts\install.ps1
# -Prefix names another folder than %LOCALAPPDATA%\Programs\Veintap. On Linux, WSL and macOS, use install.sh.
# The work is in tools\install.blood. This only finds what that needs.
param([string]$Prefix = (Join-Path $env:LOCALAPPDATA 'Programs\Veintap'))
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

foreach ($tool in 'blood', 'git', 'curl.exe') {
    if (-not (Get-Command $tool -CommandType Application -ErrorAction SilentlyContinue)) { throw "install.ps1: $tool is not on your PATH" }
}
$oldest = '0.0.25'
$env:BLOOD_VERSION = ((& blood --version | Select-Object -First 1) -split '\s+')[1]
if ([version]($env:BLOOD_VERSION -replace '-.*') -lt [version]$oldest) { throw "install.ps1: Veintap needs Blood $oldest or newer, and this is $env:BLOOD_VERSION" }
& (Join-Path $PSScriptRoot 'tools.ps1') install $Prefix
