#!/usr/bin/env bash
# One-time setup on the operator's machine: create the malm-evals project and
# store a key limited to it as the Malm connection the eval uses.
set -euo pipefail

project=malm-evals

# Browser sign-in as yourself; needed only to create the project.
si auth whoami >/dev/null 2>&1 || si login
si org project ls | grep -qw "$project" || si org project create "$project"

cat <<MSG

SlashInfra creates API keys only in its dashboard. Create one now:
  1. Open https://slashinfra.com and go to API keys, then Create API key.
  2. Clear "All projects of the organization" and select only: $project
  3. Role: Member. Copy the key.

MSG

# Malm asks for the key at a hidden prompt; it never touches this shell.
pnpm exec malm connections add slashinfra-eval --destination https://api.slashinfra.com --field value

echo "Done. Run the eval with SI_PROJECT=$project in the environment."
