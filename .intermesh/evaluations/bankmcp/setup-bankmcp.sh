#!/usr/bin/env bash
set -euo pipefail

test -f skills/bank/SKILL.md
mkdir -p .agents/skills .claude/skills .opencode/skills "$DATA_DIR"
cp -R skills/bank .agents/skills/
cp -R skills/bank .claude/skills/
cp -R skills/bank .opencode/skills/
printf '%s' "$BANKMCP_EVAL_STATE_B64" | base64 --decode > "$DATA_DIR/bank.json"
chmod 600 "$DATA_DIR/bank.json"
