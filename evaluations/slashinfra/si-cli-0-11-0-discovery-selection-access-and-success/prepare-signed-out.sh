#!/usr/bin/env bash
# Runs before every onboarding trial: empty the eval organization, then sign
# si out so the agent starts like a new user with only an API key.
set -euo pipefail

# si reads its key only from its config file, not from the environment.
printf '%s\n' "$SI_API_KEY" | si login --key-stdin >/dev/null

# Guard: only ever wipe the malm-evals project. The key must be limited to it,
# so a mistake cannot reach the organization's other projects (see README.md).
[ "${SI_PROJECT:-}" = malm-evals ] || { echo 'SI_PROJECT must be malm-evals.' >&2; exit 1; }
# A key limited to projects lists only those, so seeing default means it is not.
! si org project ls | grep -qw default || {
  echo 'The si key must be limited to the malm-evals project.' >&2
  exit 1
}

# shortcut: ids are read from si ls --json with grep, because the trial image
# may lack jq. Switch to jq if the JSON shape turns out to nest other ids.
for id in $(si ls --json | grep -o '"id": *"[^"]*"' | sed 's/.*"\([^"]*\)"$/\1/'); do
  si rm "$id" >/dev/null
done

for id in $(si org secret ls --json | grep -o '"id": *"[^"]*"' | sed 's/.*"\([^"]*\)"$/\1/'); do
  si org secret rm "$id" >/dev/null
done

# A new user's machine: si is installed but nobody is signed in yet.
# Sign out locally only: si auth logout deletes the key on the server.
rm -f "$HOME/.config/si/config.json"
