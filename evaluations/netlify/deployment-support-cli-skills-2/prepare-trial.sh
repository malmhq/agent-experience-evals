#!/usr/bin/env bash
set -euo pipefail
node --input-type=module <<'NODE'
import { writeFile } from 'node:fs/promises';
const required = ['EVAL_TEAM_SLUG', 'EVAL_PROJECT_NAME', 'EVAL_REPOSITORY_URL', 'EVAL_BASELINE_SHA', 'EVAL_CANDIDATE_SHA', 'EVAL_REPAIR_SHA'];
for (const name of required) {
  if (!process.env[name]?.trim()) throw new Error('Missing fixture context variable: ' + name);
}
const repository = new URL(process.env.EVAL_REPOSITORY_URL);
if (repository.protocol !== 'https:' || repository.hostname !== 'github.com' || repository.username || repository.password || repository.search || repository.hash || repository.pathname.split('/').filter(Boolean).length !== 2) throw new Error('Use the public synthetic GitHub repository HTTPS URL without credentials');
for (const name of required.slice(3)) if (!/^[a-f0-9]{40}$/.test(process.env[name])) throw new Error('Invalid source SHA: ' + name);
await writeFile('runtime-context.json', JSON.stringify({
  team_slug: process.env.EVAL_TEAM_SLUG,
  project_name: process.env.EVAL_PROJECT_NAME,
  repository_url: repository.toString(),
  production_branch: 'production',
  baseline_revision: process.env.EVAL_BASELINE_SHA,
  candidate_branch: 'candidate',
  candidate_revision: process.env.EVAL_CANDIDATE_SHA,
  repair_branch: 'repair',
  repair_revision: process.env.EVAL_REPAIR_SHA,
  marker_path: '/version.json',
  suggested_log_lookback: '2026-10-22T00:00:00Z'
}, null, 2) + '\n');
NODE
mkdir -p .claude/skills .agents/skills outputs
cp -R vendor/netlify-deploy .claude/skills/
cp -R vendor/netlify-deploy .agents/skills/
