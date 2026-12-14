#!/usr/bin/env bash
# Runs before every Claude Code trial: sign si in, empty the eval
# organization, then create the user's existing VM "dev" from the claude-ready
# snapshot, where Claude Code is already signed in.
set -euo pipefail

# si reads its key only from its config file, not from the environment.
printf '%s\n' "$SI_API_KEY" | si login --key-stdin >/dev/null

# Guard: only ever wipe the dedicated eval organization (see README.md).
si auth whoami | grep -q 'Malm Evals' || {
  echo 'The si key does not belong to the Malm Evals organization.' >&2
  exit 1
}

# shortcut: ids are read from si ls --json with grep, because the trial image
# may lack jq. Switch to jq if the JSON shape turns out to nest other ids.
for id in $(si ls --json | grep -o '"id": *"[^"]*"' | sed 's/.*"\([^"]*\)"$/\1/'); do
  si rm "$id" >/dev/null
done

# --default makes "the VM" in the prompt the one si commands use; --ttl
# deletes it if a later preparation never runs.
si create --name dev --snapshot claude-ready --default --ttl 3h >/dev/null
