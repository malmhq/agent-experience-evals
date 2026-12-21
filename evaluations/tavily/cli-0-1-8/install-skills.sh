#!/usr/bin/env bash
set -euo pipefail

mkdir -p .claude/skills
cp -R .agents/skills/. .claude/skills/
