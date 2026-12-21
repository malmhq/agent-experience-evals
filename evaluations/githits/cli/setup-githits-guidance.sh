#!/usr/bin/env bash
set -euo pipefail

# Install the original skills shipped with the exact candidate version.
# This CLI evaluation intentionally does not configure an MCP connection.
candidate_root="$(npm root -g)/githits"
test "$(githits --version)" = "0.22.0"
for skill in githits-code githits-package githits-mcp githits-onboarding; do
  test -f "$candidate_root/skills/$skill/SKILL.md"
done

mkdir -p .agents/skills
cp -R "$candidate_root/skills/." .agents/skills/
