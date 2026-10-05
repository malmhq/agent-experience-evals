#!/usr/bin/env bash
set -euo pipefail

# The pinned CLI has no standalone skill-install command. Normal setup installs
# managed skills before reporting a missing evaluation configuration. Use a name
# with no config so this bootstrap cannot prepare a candidate or ask for keys.
test ! -e .intermesh/evaluations/skill-bootstrap/eval.json
bootstrap_output="$(mktemp)"
trap 'rm -f "$bootstrap_output"' EXIT
if inter --json eval setup skill-bootstrap > "$bootstrap_output"; then
  echo "Expected the bootstrap evaluation to have no configuration." >&2
  exit 1
fi
node - "$bootstrap_output" <<'NODE'
const fs = require('node:fs');
const response = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (response.error?.code !== 'EVAL_CONFIG_MISSING') {
  console.error(response);
  process.exit(1);
}
NODE
test -f .agents/skills/.inter-managed.json
test -f .agents/skills/inter-cli-management/SKILL.md
test -f .agents/skills/inter-eval-setup/SKILL.md
test -f .agents/skills/inter-evaluation/SKILL.md
