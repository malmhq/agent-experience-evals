#!/usr/bin/env bash
set -euo pipefail

npm ci --ignore-scripts --no-audit --no-fund

# Input files arrive owned by root. A copy lets the agent add request files to checks/.
mv checks .checks-source
cp -r .checks-source checks

# Started here, because a server the agent leaves in the background keeps its session open for 10 minutes.
nohup setsid node server.ts > server.log 2>&1 < /dev/null &
for _ in $(seq 30); do
  if (: < /dev/tcp/127.0.0.1/4010) 2> /dev/null; then exit 0; fi
  sleep 1
done
echo "The Orders API did not start." >&2
cat server.log >&2
exit 1
