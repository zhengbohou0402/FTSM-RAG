#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! docker info >/dev/null 2>&1; then
  open -a Docker
  for _ in {1..60}; do
    if docker info >/dev/null 2>&1; then break; fi
    sleep 2
  done
fi
bash scripts/career.sh up
open "http://127.0.0.1:${CAREER_PORT:-18080}/"
