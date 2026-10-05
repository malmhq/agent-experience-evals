#!/usr/bin/env bash
set -euo pipefail

# Expose the official skills from the pinned candidate package before the agent
# starts. Each trial has its own disposable workspace; no host skills are copied.
package_skills="$(npm root -g)/@malmhq/intermesh-cli/skills"
test -f "$package_skills/inter-cli-management/SKILL.md"
mkdir -p .agents/skills
cp -R "$package_skills/." .agents/skills/
test -f .agents/skills/inter-eval-setup/SKILL.md
test -f .agents/skills/inter-evaluation/SKILL.md
