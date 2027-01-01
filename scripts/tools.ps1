#Requires -Version 5.1
# Runs a command of tools\, as tools.sh does on other systems. Builds it first if its source has changed.
#   powershell -ExecutionPolicy Bypass -File scripts\tools.ps1 COMMAND ARGS
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$env:VEINTAP_ROOT = Split-Path -Parent $PSScriptRoot
if (-not $env:BLOOD_VERSION) { $env:BLOOD_VERSION = ((& blood --version | Select-Object -First 1) -split '\s+')[1] }
$source = @(Get-ChildItem -File "$env:VEINTAP_ROOT\tools\*.blood" | Sort-Object Name)
$fit = @(Get-ChildItem -File "$env:VEINTAP_ROOT\tools\fit\*.blood" | Sort-Object Name)
$sums = ($source + $fit | ForEach-Object { (Get-FileHash -Algorithm SHA256 $_.FullName).Hash.Substring(0, 8) }) -join ''
$hash = [Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::ASCII.GetBytes($sums))
$folder = Join-Path $env:LOCALAPPDATA "veintap-tools\$env:BLOOD_VERSION-$([BitConverter]::ToString($hash, 0, 8).Replace('-', ''))"
$program = Join-Path $folder 'tools.exe'
if (-not (Test-Path $program)) {
    $work = Join-Path $folder "build-$PID"
    New-Item -ItemType Directory -Force -Path "$work\fit" | Out-Null
    try {
        $source | Copy-Item -Destination $work
        $fit | Copy-Item -Destination "$work\fit"
        Push-Location $work
        try {
            foreach ($command in @('pkg', 'lock'), @('build', '.', '-o', 'built.exe')) {
                & blood @command | Out-Host
                if ($LASTEXITCODE -ne 0) { throw "tools.ps1: blood $($command[0]) failed" }
            }
        } finally { Pop-Location }
        Move-Item -Force "$work\built.exe" $program
    } finally { Remove-Item -Recurse -Force $work }
}
& $program @args
if ($LASTEXITCODE -ne 0) { throw "tools.ps1: $($args[0]) failed" }
