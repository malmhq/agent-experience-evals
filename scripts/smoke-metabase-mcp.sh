#!/usr/bin/env bash

set -euo pipefail

readonly image='metabase/metabase@sha256:0ad51a232989d57795e681f9e1171c92869d6c76004943340d9d9ac1f7644bda'
readonly container="metabase-mcp-smoke-${RANDOM}"
readonly port=3030
readonly base_url="http://localhost:${port}"
readonly password="LocalOnly-${RANDOM}${RANDOM}${RANDOM}!"

require() {
  command -v "$1" >/dev/null 2>&1 || {
    printf 'Missing required command: %s\n' "$1" >&2
    exit 1
  }
}

cleanup() {
  docker rm -f "$container" >/dev/null 2>&1 || true
}

for command in curl docker jq; do
  require "$command"
done

trap cleanup EXIT

docker run -d --rm --name "$container" -p "127.0.0.1:${port}:3000" \
  -e "MB_SITE_URL=http://host.docker.internal:${port}" \
  -e MB_ANON_TRACKING_ENABLED=false \
  -e JAVA_TIMEZONE=UTC \
  "$image" >/dev/null

properties=''
for attempt in $(seq 1 45); do
  if properties=$(curl -fsS --max-time 2 "$base_url/api/session/properties" 2>/dev/null); then
    break
  fi
  sleep 2
done

[ -n "$properties" ] || {
  printf 'Metabase did not become ready.\n' >&2
  docker logs --tail 50 "$container" >&2
  exit 1
}

setup_token=$(printf '%s' "$properties" | jq -re '.["setup-token"]')
setup_body=$(jq -nc --arg token "$setup_token" --arg password "$password" '
  {
    token: $token,
    user: {
      first_name: "Sample",
      last_name: "Probe",
      email: "sample-probe@example.test",
      password: $password
    },
    prefs: {site_name: "Metabase MCP sample probe", allow_tracking: false},
    database: null
  }
')

curl -fsS --max-time 30 -o /dev/null \
  -H 'Content-Type: application/json' \
  --data "$setup_body" \
  "$base_url/api/setup"

session_body=$(jq -nc --arg password "$password" \
  '{username: "sample-probe@example.test", password: $password}')
metabase_session=$(curl -fsS --max-time 30 \
  -H 'Content-Type: application/json' \
  --data "$session_body" \
  "$base_url/api/session" | jq -re '.id')

headers=$(mktemp)
body=$(mktemp)
trap 'rm -f "$headers" "$body"; cleanup' EXIT

initialize='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"metabase-mcp-smoke","version":"1.0.0"}}}'
curl -fsS --max-time 30 -D "$headers" -o "$body" \
  -H 'Content-Type: application/json' \
  -H 'Accept: text/event-stream' \
  -H "X-Metabase-Session: $metabase_session" \
  --data "$initialize" \
  "$base_url/api/metabase-mcp"

mcp_session=$(awk 'BEGIN { IGNORECASE = 1 } /^Mcp-Session-Id:/ { sub(/^[^:]*: /, ""); sub(/\r$/, ""); print; exit }' "$headers")
[ -n "$mcp_session" ] || {
  printf 'Metabase did not return an MCP session identifier.\n' >&2
  exit 1
}

call_mcp() {
  local payload=$1

  curl -fsS --max-time 30 \
    -H 'Content-Type: application/json' \
    -H 'Accept: text/event-stream' \
    -H "X-Metabase-Session: $metabase_session" \
    -H "Mcp-Session-Id: $mcp_session" \
    --data "$payload" \
    "$base_url/api/metabase-mcp" |
    sed -n 's/^data: //p'
}

search=$(call_mcp '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search","arguments":{"term_queries":"orders","semantic_queries":null}}}')
printf '%s\n' "$search" | jq -e '
  .result.isError != true and
  ([.result.content[].text] | join("\n") | contains("Orders"))
' >/dev/null
printf 'search: passed\n'

resource=$(call_mcp '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"read_resource","arguments":{"uris":["metabase://table/2"]}}}')
printf '%s\n' "$resource" | jq -e '
  .result.isError != true and
  (.result.structuredContent.resources[] | select(.uri == "metabase://table/2"))
' >/dev/null
printf 'read_resource: passed\n'

question=$(call_mcp '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"execute_question","arguments":{"id":20}}}')
printf '%s\n' "$question" | jq -e '
  .result.isError != true and
  .result.structuredContent.status == "completed" and
  (.result.structuredContent.row_count | type == "number")
' >/dev/null
printf 'execute_question: passed\n'
