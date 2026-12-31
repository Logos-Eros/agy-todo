#!/usr/bin/env sh
set -eu
ROOT="$(cd "$(dirname "$0")" && pwd)"
node "$ROOT/scripts/uninstall.mjs" "$@"
