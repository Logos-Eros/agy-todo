#!/usr/bin/env sh
set -eu
ROOT="$(cd "$(dirname "$0")" && pwd)"
if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js (>= 20) is required." >&2
  exit 1
fi
cd "$ROOT"
if [ ! -d "$ROOT/node_modules" ]; then
  npm install
fi
node "$ROOT/scripts/install.mjs" --build "$@"
