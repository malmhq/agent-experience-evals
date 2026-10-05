#!/usr/bin/env bash
set -euo pipefail

if ! test -s runtime-context.json; then
  printf "%s\n" "Evaluation fixtures are not provisioned: inputs/runtime-context.json is required." >&2
  exit 2
fi
test -f skills/cloudflare/SKILL.md
mkdir -p .agents/skills .claude/skills .opencode/skills
cp -R skills/cloudflare .agents/skills/
cp -R skills/cloudflare .claude/skills/
cp -R skills/cloudflare .opencode/skills/
