$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error 'Node.js (>= 20) is required. Please install Node.js first.'
}
Set-Location $root
if (-not (Test-Path (Join-Path $root 'node_modules'))) {
  npm install
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
node (Join-Path $root 'scripts\install.mjs') --build @args
exit $LASTEXITCODE
