#!/usr/bin/env bash
# Save the eval key from the slashinfra-eval connection as the si sign-in.
# si reads its key only from its config file, not from the environment.
set -euo pipefail
printf '%s\n' "$SI_API_KEY" | si login --key-stdin >/dev/null
