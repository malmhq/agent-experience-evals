#!/usr/bin/env bash

set -euo pipefail

readonly repository_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
readonly compose_file="$repository_root/.intermesh/evaluations/metabase-mcp/compose.yaml"
readonly evaluation_name='metabase-mcp'
readonly base_url='http://localhost:3030'
readonly local_password="LocalOnly-$(openssl rand -hex 24)!"

compose=(docker compose -f "$compose_file")

require() {
  command -v "$1" >/dev/null 2>&1 || {
    printf 'Missing required command: %s\n' "$1" >&2
    exit 1
  }
}

cleanup() {
  "${compose[@]}" down --remove-orphans >/dev/null 2>&1 || true
}

for command in curl docker jq openssl pnpm; do
  require "$command"
done

trap cleanup EXIT

cleanup
"${compose[@]}" up -d

properties=''
for attempt in $(seq 1 45); do
  if properties=$(curl -fsS --max-time 2 "$base_url/api/session/properties" 2>/dev/null); then
    break
  fi
  sleep 2
done

[ -n "$properties" ] || {
  printf 'Metabase did not become ready.\n' >&2
  "${compose[@]}" logs --tail 50 >&2
  exit 1
}

setup_token=$(printf '%s' "$properties" | jq -re '."setup-token"')
setup_body=$(jq -nc --arg token "$setup_token" --arg password "$local_password" '
  {
    token: $token,
    user: {
      first_name: "Eval",
      last_name: "User",
      email: "eval-user@example.test",
      password: $password
    },
    prefs: {site_name: "Metabase MCP evaluation", allow_tracking: false},
    database: null
  }
')

curl -fsS --max-time 30 -o /dev/null \
  -H 'Content-Type: application/json' \
  --data "$setup_body" \
  "$base_url/api/setup"

session_body=$(jq -nc --arg password "$local_password" \
  '{username: "eval-user@example.test", password: $password}')
metabase_session=$(curl -fsS --max-time 30 \
  -H 'Content-Type: application/json' \
  --data "$session_body" \
  "$base_url/api/session" | jq -re '.id')

export METABASE_SESSION="$metabase_session"

pnpm exec inter --json --project-dir "$repository_root" eval setup "$evaluation_name"

for argument in "$@"; do
  if [ "$argument" = '--dry-run' ]; then
    pnpm exec inter --project-dir "$repository_root" --dry-run eval run "$evaluation_name"
    exit 0
  fi
done

pnpm exec inter --project-dir "$repository_root" eval run "$evaluation_name" "$@"
