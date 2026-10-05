#!/usr/bin/env bash
set -euo pipefail

if ! test -s runtime-context.json; then
  printf "%s\n" "Evaluation fixtures are not provisioned: inputs/runtime-context.json is required." >&2
  exit 2
fi
test -f skills/use-railway/SKILL.md
mkdir -p .agents/skills .claude/skills .opencode/skills
cp -R skills/use-railway .agents/skills/
cp -R skills/use-railway .claude/skills/
cp -R skills/use-railway .opencode/skills/
