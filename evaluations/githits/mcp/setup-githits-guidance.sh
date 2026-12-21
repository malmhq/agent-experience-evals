#!/usr/bin/env bash
set -euo pipefail

# The staged skills are copied verbatim from the githits@0.22.0 npm package.
# Intermesh connects the trial agent to the hosted MCP through its credential proxy.
for skill in githits-code githits-package githits-mcp githits-onboarding; do
  test -f "skills/$skill/SKILL.md"
done

mkdir -p .agents/skills
cp -R skills/. .agents/skills/
