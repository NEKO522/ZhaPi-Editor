# Build offline from the supplied assets and pinned runtime.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$node = (Get-Command node.exe -ErrorAction Stop).Source
& $node .\tools\build.cjs --prepare
if ($LASTEXITCODE -ne 0) { throw 'Dependencies not found or invalid.' }
if (-not (Test-Path -LiteralPath 'vendor\electron\electron.exe')) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::ExtractToDirectory((Join-Path $PSScriptRoot 'vendor\runtime.zip'),(Join-Path $PSScriptRoot 'vendor\electron'))
}
& $node .\tools\build.cjs
if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }

