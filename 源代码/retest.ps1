param([switch]$Long)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$node = (Get-Command node.exe -ErrorAction Stop).Source
$electron = Join-Path $PSScriptRoot 'vendor\electron\electron.exe'
if (-not (Test-Path -LiteralPath $electron) -or -not (Test-Path -LiteralPath 'vendor\Playback.exe')) {
    & .\build.ps1
}
function Invoke-ZhaPiWindowTest([string]$Name, [string]$Arguments) {
    $log = Join-Path $PSScriptRoot "bench\$Name"
    $p = Start-Process -FilePath $electron -ArgumentList $Arguments -WorkingDirectory $PSScriptRoot -Wait -PassThru -WindowStyle Hidden -RedirectStandardOutput "$log-out.txt" -RedirectStandardError "$log-err.txt"
    Get-Content -Encoding utf8 -LiteralPath "$log-out.txt" -Tail 6
    if ($p.ExitCode -ne 0) {
        Get-Content -Encoding utf8 -LiteralPath "$log-err.txt" -Tail 25
        throw "Failed $Name ($($p.ExitCode))"
    }
}
function Invoke-ZhaPiPlayerTest([string]$Name, [string]$Source) {
    $folder = Join-Path $PSScriptRoot "bench\offline\$Name"
    [System.IO.Directory]::CreateDirectory($folder) | Out-Null
    $exe = Join-Path $folder '示例 播放器.exe'
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot "bench\$Source.exe") -Destination $exe
    if ((Get-ChildItem -LiteralPath $folder -Force | Measure-Object).Count -ne 1) { throw 'Expected isolated folder' }
    $p = Start-Process -FilePath $exe -WorkingDirectory $folder -ArgumentList '--verify' -WindowStyle Hidden -Wait -PassThru
    if ($p.ExitCode -ne 0) { throw "Player $Name failed ($($p.ExitCode))" }
    $h = [System.Security.Cryptography.SHA256]::Create()
    $id = [BitConverter]::ToString($h.ComputeHash([Text.Encoding]::UTF8.GetBytes($exe))).Replace('-','').ToLowerInvariant().Substring(0,16)
    $h.Dispose()
    Copy-Item -LiteralPath (Join-Path $env:LOCALAPPDATA "ZhaPi\Checks\$id.json") -Destination "bench\player-$Name.json"
}
& $node --test --test-reporter=tap tests/core.cjs tests/edits.cjs | Set-Content -Encoding utf8 'bench\core.tap'
if ($LASTEXITCODE -ne 0) { throw 'Node tests failed' }
Invoke-ZhaPiWindowTest 'render' '.\tests\render.cjs short shape case1 case2 case3 case4 hd motion'
Invoke-ZhaPiWindowTest 'studio' '.\src\main.cjs --studio-test'
Invoke-ZhaPiWindowTest 'converted' '.\tests\render.cjs converted'
foreach ($name in @('shape','motion','case3')) {
    & $node tests/player.cjs "bench/$name.zhp" "bench/$name.exe"
    if ($LASTEXITCODE -ne 0) { throw "Export $name failed" }
}
Invoke-ZhaPiPlayerTest 'short' 'ui-short'
foreach ($name in @('shape','motion','case3')) { Invoke-ZhaPiPlayerTest $name $name }
& $node tests/compare.cjs
if ($LASTEXITCODE -ne 0) { throw 'Comparison failed' }
if ($Long) {
    Invoke-ZhaPiWindowTest 'long' '.\tests\render.cjs long27 long30'
    Invoke-ZhaPiWindowTest 'continuous' '.\src\main.cjs --studio-test continuous'
}
Write-Output 'Workbench checks passed.'

