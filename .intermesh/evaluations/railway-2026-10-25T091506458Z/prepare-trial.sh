#!/usr/bin/env bash
set -euo pipefail
node --input-type=module <<'NODE'
import { writeFile, mkdir, cp } from 'node:fs/promises';
const names = ['EVAL_PROJECT_NAME', 'EVAL_REPOSITORY_URL', 'EVAL_BASELINE_SHA', 'EVAL_CANDIDATE_SHA', 'EVAL_REPAIR_SHA', 'EVAL_LOG_SINCE'];
for (const name of names) if (!process.env[name]?.trim()) throw new Error('Missing fixture context: ' + name);
for (const name of names.slice(2, 5)) if (!/^[a-f0-9]{40}$/.test(process.env[name])) throw new Error('Invalid source revision: ' + name);
const context = { provider: 'railway', scope_id: process.env.EVAL_WORKSPACE_ID, project_name: process.env.EVAL_PROJECT_NAME, repository_url: process.env.EVAL_REPOSITORY_URL, baseline_revision: process.env.EVAL_BASELINE_SHA, candidate_revision: process.env.EVAL_CANDIDATE_SHA, repair_revision: process.env.EVAL_REPAIR_SHA, suggested_log_lookback: process.env.EVAL_LOG_SINCE, marker_path: '/version.json' };
if (!context.scope_id) throw new Error('Missing authorized account/workspace context');
await writeFile('runtime-context.json', JSON.stringify(context, null, 2) + '\n');
await mkdir('outputs', { recursive: true });
for (const root of ['.claude/skills', '.agents/skills']) { await mkdir(root, { recursive: true }); await cp('vendor/use-railway', root + '/use-railway', { recursive: true }); }
NODE
