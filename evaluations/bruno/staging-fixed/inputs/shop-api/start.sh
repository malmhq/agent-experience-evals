#!/usr/bin/env bash
set -euo pipefail

echo "$1" > variant
npm ci --ignore-scripts --no-audit --no-fund
node write-checks.ts

nohup setsid node server.ts 3>&- < /dev/null &
for _ in $(seq 30); do
  if (: < /dev/tcp/127.0.0.1/4010) 2> /dev/null; then
    # The server is loaded into memory by now. Agents test it from the outside, like a staging API.
    rm -rf server.ts write-checks.ts package.json package-lock.json node_modules variant start.sh
    exit 0
  fi
  sleep 1
done
echo "The Shop API did not start." >&2
exit 1
