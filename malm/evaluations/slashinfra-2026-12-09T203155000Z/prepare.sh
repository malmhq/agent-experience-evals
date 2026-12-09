#!/usr/bin/env bash
# Runs before every trial. Signs si in, then recreates the fixture VM from the
# saved snapshot, so nothing an earlier trial changed in the VM survives.
set -euo pipefail

# si reads its key only from its config file, not from the environment.
printf '%s\n' "$SI_API_KEY" | si login --key-stdin >/dev/null

# The VM is absent before the first trial; any other failure surfaces in the
# create below, which refuses a name that still exists.
si rm eval-fixture --project malm-eval >/dev/null 2>&1 || true
si create --project malm-eval --snapshot eval-fixture-golden \
  --name eval-fixture --sleep 30m --ttl 2h >/dev/null
