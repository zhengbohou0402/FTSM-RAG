#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
dir=.runtime/career
mkdir -p "$dir/reports" "$dir/no-adc"
if [[ ! -s "$dir/stack.env" ]]; then
  for key in CAREER_DB_PASSWORD CAREER_MQ_PASSWORD CAREER_SESSION; do
    printf '%s=%s\n' "$key" "$(openssl rand -hex 32)"
  done > "$dir/stack.env"
fi
env_args=()
if [[ -f .env ]]; then env_args+=(--env-file .env); fi
if [[ -z "${CAREER_ADC:-}" && -f .gcp/application_default_credentials.json ]]; then
  export CAREER_ADC="$PWD/.gcp/application_default_credentials.json"
fi
compose(){ docker compose "${env_args[@]}" --env-file "$dir/stack.env" -p ftsm-career -f compose.career.yml "$@"; }
case "${1:-up}" in
  up)
    if [[ ! -d "$dir/data" ]]; then
      python3 scripts/seed_career.py
    fi
    compose build gateway rag
    compose up -d --no-build --pull missing --wait --wait-timeout 210
    python3 scripts/career_smoke.py
    if [[ -f results/v3_105/rag_eval_answer/rag_eval.json && ! -f "$dir/replay.ok" ]]; then
      compose exec -T rag python -m scripts.career_eval replay
      touch "$dir/replay.ok"
    fi
    ;;
  down) compose down ;;
  ps) compose ps ;;
  check) python3 scripts/career_smoke.py "${@:2}" ;;
  eval) compose exec -T rag python -m scripts.career_eval "${@:2}" ;;
  *) echo 'Usage: scripts/career.sh up|down|ps|check|eval'; exit 2 ;;
esac
