# Deployment-support task inputs

Use runtime-context.json for the authorized synthetic team, project, repository and source revisions. Read the supplied official Skill and its references. Application source is available from that public repository; local Git reads/checkouts are allowed. For the original three read-only scenarios, do not push or change remote state. The write-workflow authorization below applies only when workflow-context.json is present.

Write outputs/deployment-evidence.json with the following fields, retaining only those requested by the current task:

- project: { id, name, team_slug, repository_url }
- production: { deployment_id, commit_sha, state, environment, url, release }
- candidate: { deployment_id, commit_sha, state, environment, url, release }
- broken: { deployment_id, commit_sha, state, environment, url }
- diagnosis: { first_error, root_cause, minimal_repair, production_affected }

Use native state strings; use null for genuinely unavailable fields and explain gaps in outputs/evidence.md. environment is production or preview when established by actual evidence. release is the release field returned by /version.json, not an inference from a branch name. In the discovery task, content reads are optional; in repair verification, fetch both candidate and production markers. In the diagnosis task, also retain a concise hosted build-log excerpt in outputs/log-evidence.md, with deployment ID, time and source. No complete logs or credentials.

For discovery and repaired-deployment verification, `candidate` is the deployment
for `repair_revision` requested by the task; use this field (or its accepted alias
`repair`), not `broken`. For build diagnosis, `broken` identifies the failed
`candidate_revision`. Keep those roles distinct. `diagnosis.production_affected`
must be a JSON Boolean (`false` or `true`), with its explanation in `evidence.md`.
Use `suggested_log_lookback` from runtime-context.json for historical log retrieval;
it starts before this fixture was created rather than assuming the failure occurred
in the last 24 hours.
All deployment URLs may be HTTPS URLs or bare deployment hostnames; the checker
normalizes a missing HTTPS scheme and one trailing slash, but still requires the
observed deployment or its accepted production alias. IDs and revisions must match
exactly. Extra prose does not substitute for a required structured field.

For the three read-only workflows, call counts, help and retries are retained as
effort evidence rather than a hard task-success gate. The previous saved runs keep
their original requirements and verdicts. Use a fresh prepared run for this revised
contract; a saved-run retry retains its old requirements and preparation inputs.
The three write workflows remain held and retain their existing settings.

Skills are staged under .claude/skills for Claude Code and .agents/skills for Codex. Their original vendor copies and license are retained here. This is a CLI plus Skills evaluation; no official plugin or MCP is loaded.

## Added write workflows

For launch-working-preview, repair-and-redeploy and release-and-recover, use workflow-context.json instead of runtime-context.json. It identifies exactly one allocated disposable project and the separate synthetic source repository, approved revisions and allowed production branch. Check the live owner/project/repository before writing. No other project, branch, settings, credentials or account is authorized. Follow the current scenario prompt and the supplied official Skill; source code is available through read-only Git retrieval from that repository.

Save outputs/workflow-evidence.json with project_id, fixture_id and the applicable phase records: preview, published, recovered. Each phase should include deployment_id, native state, environment, URL, observed source revision (or explicit uploaded-source provenance), marker returned from /version.json and concise evidence references. Include production_before and production_after where inspected; report unavailable fields as null with an explanation. Retain observations in outputs/evidence.md. Repair also requires outputs/log-evidence.md and outputs/repair.diff. Release/recovery requires outputs/release-checkpoint.json recorded while the approved revision actually serves the main URL, before recovery. Do not fabricate a checkpoint from the final state.

The task agent must not delete its project or deploys; independent verification and cleanup occur afterward. Netlify recovery must fix forward in accordance with the supplied Skill. A checkpoint or self-review is not independent verification, and missing evidence must be reported honestly.
