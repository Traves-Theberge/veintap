#Requires -Version 5.1
# Builds Veintap and installs it for this user, on Windows itself. Run it with:
#   powershell -ExecutionPolicy Bypass -File scripts\install.ps1
# -Prefix names another folder than %LOCALAPPDATA%\Programs\Veintap. On Linux, WSL and macOS, use install.sh.
param([string]$Prefix = (Join-Path $env:LOCALAPPDATA 'Programs\Veintap'))
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$repo = Split-Path -Parent $PSScriptRoot
# Blood takes no byte order mark, which Out-File would write.
$utf8 = New-Object System.Text.UTF8Encoding $false

function Read-Source([string]$Path) { [IO.File]::ReadAllText((Join-Path $repo $Path), $utf8) }
function Invoke-Blood {
    & blood @args
    if ($LASTEXITCODE -ne 0) { throw "install.ps1: blood $($args[0]) failed" }
}

foreach ($tool in 'blood', 'git') {
    if (-not (Get-Command $tool -CommandType Application -ErrorAction SilentlyContinue)) { throw "install.ps1: $tool is not on your PATH" }
}

# Veintap is built with the Blood that builds your apps.
$oldest = '0.0.25'
$version = ((& blood --version | Select-Object -First 1) -split '\s+')[1]
if ([version]($version -replace '-.*') -lt [version]$oldest) { throw "install.ps1: Veintap needs Blood $oldest or newer, and this is $version" }

# Only the packages that the program and the picker need: the others have large dependencies.
$used = New-Object System.Collections.Generic.List[string]
function Add-Package([string]$Name) {
    if ($used.Contains($Name)) { return }
    $used.Add($Name)
    foreach ($dep in [regex]::Matches((Read-Source "packages\$Name\package.blood"), 'Dep \{ name: "veintap\.([a-z-]*)"')) { Add-Package $dep.Groups[1].Value }
}
Add-Package 'cli'
Add-Package 'web'

$work = Join-Path ([IO.Path]::GetTempPath()) "veintap-$([guid]::NewGuid().ToString('N'))"
$built = Join-Path $work 'built'
try {
    New-Item -ItemType Directory -Force -Path "$work\packages", "$built\packages" | Out-Null
    foreach ($name in $used) { Copy-Item -Recurse (Join-Path $repo "packages\$name") "$work\packages\$name" }
    $members = ($used | ForEach-Object { "`"packages/$_`"" }) -join ', '
    $grants = [regex]::Match((Read-Source 'workspace.blood'), '(?ms)^    grants: \[.*?^    \]').Value
    # As scripts/pin.sh does: before 0.0.27, a Grant can't say where its packages are from.
    if ([version]($version -replace '-.*') -lt [version]'0.0.27') { $grants = $grants.Replace('Grant { source: .Blood, ', 'Grant { ') }
    [IO.File]::WriteAllText("$work\workspace.blood", "Workspace {`n    members: [$members]`n    toolchain: `"$version`"`n$grants`n}`n", $utf8)
    $pinned = [regex]::Match((Read-Source 'workspace.blood'), 'toolchain: "([^"]*)"').Groups[1].Value
    if ($version -eq $pinned -and (Test-Path "$repo\package.lock")) { Copy-Item "$repo\package.lock" $work }

    # blood-web's browser file, from the revision that the picker is built with.
    $rev = [regex]::Match((Read-Source 'packages\web\package.blood'), 'rev: "([0-9a-f]*)"').Groups[1].Value
    $sum = 'ee7a888f44edfa51099a4505876afb41029f27dbbcd28f45e6d875e64fe4b393'
    $dom = "$built\blood-dom.min.js"
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    for ($try = 1; ; $try++) {
        try { Invoke-WebRequest -UseBasicParsing -Uri "https://raw.githubusercontent.com/anomalyco/blood-web/$rev/js/blood-dom.min.js" -OutFile $dom; break }
        catch { if ($try -eq 4) { throw }; Start-Sleep -Seconds (2 * $try) }
    }
    if ((Get-FileHash -Algorithm SHA256 $dom).Hash -ne $sum) { throw 'install.ps1: blood-dom.min.js is not the file that Veintap expects' }
    Copy-Item "$repo\packages\web\js\veintap.js", "$repo\LICENSE" $built

    # The source of the picker for apps made with ui: Blood builds it into the development copy.
    foreach ($name in 'index', 'veintap', 'overlay') {
        New-Item -ItemType Directory -Path "$built\packages\$name" | Out-Null
        Get-ChildItem -File "$repo\packages\$name\*.blood" | Where-Object { $_.Name -notlike '*_tests.blood' } | Copy-Item -Destination "$built\packages\$name"
    }
    New-Item -ItemType Directory -Path "$built\packages\overlay\js" | Out-Null
    Copy-Item "$repo\packages\overlay\js\overlay.js" "$built\packages\overlay\js"

    Push-Location $work
    try {
        Invoke-Blood pkg lock
        Invoke-Blood build veintap.cli.main -o built/veintap.exe
        Invoke-Blood build veintap.web.root -o built/veintap.wasm --emit cdylib --target wasm32-unknown-unknown --opt z
    } finally { Pop-Location }

    New-Item -ItemType Directory -Force -Path $Prefix | Out-Null
    if (Test-Path "$Prefix\packages") { Remove-Item -Recurse -Force "$Prefix\packages" }
    # Blood may leave debug files beside the program.
    foreach ($name in 'veintap.exe', 'veintap.js', 'veintap.wasm', 'blood-dom.min.js', 'LICENSE') { Copy-Item -Force "$built\$name" $Prefix }
    Copy-Item -Recurse "$built\packages" $Prefix
} finally {
    if (Test-Path $work) { Remove-Item -Recurse -Force $work }
}

Write-Host "Installed veintap in $Prefix."
if (($env:Path -split ';' | ForEach-Object { $_.TrimEnd('\') }) -notcontains $Prefix.TrimEnd('\')) {
    Write-Host "Add that folder to your PATH. For this window only: `$env:Path = `"$Prefix;`$env:Path`""
}
