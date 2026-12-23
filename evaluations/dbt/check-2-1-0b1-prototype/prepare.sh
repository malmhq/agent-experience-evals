#!/usr/bin/env bash
set -euo pipefail
# Malm copies inputs as root, so rewrite the settings file to let the agent edit it.
cp dbt_project.yml own.yml
mv -f own.yml dbt_project.yml
