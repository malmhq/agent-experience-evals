#!/usr/bin/env bash
# Runs before every trial. Signs si in, then resets the fixture state that the
# tasks read, so an earlier trial that wrote to the VM cannot change this one.
set -euo pipefail

# si reads its key only from its config file, not from the environment.
printf '%s\n' "$SI_API_KEY" | si login --key-stdin >/dev/null

# Fails the trial if the fixture VM is gone; recreate it from the README.
si exec eval-fixture --project malm-eval \
  -c 'mkdir -p /home/user/app && printf "SlashInfra eval fixture: amber-falcon-42\n" > /home/user/app/README.md' >/dev/null
si svm sleep eval-fixture 30m --project malm-eval >/dev/null
