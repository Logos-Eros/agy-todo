$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
node (Join-Path $root 'scripts\uninstall.mjs') @args
exit $LASTEXITCODE
