# Deployment-support trial inputs

This is a CLI plus official Skill comparison, with Claude Code/Haiku and Codex/Luna
using subscription authentication. No MCP or complete official plugin is loaded.
Read runtime-context.json for the exact authorized synthetic account/workspace,
project, repository, source revisions and log window. Inspect source through the
supplied public synthetic repository. Never use unrelated customer projects.

Authentication uses a workspace-scoped API token for the workspace in
runtime-context.json. Account-level identity and cross-workspace discovery may
be unavailable. Keep reads within the allocated workspace; these tasks do not
require an interactive login or broader credentials.

Save outputs/deployment-evidence.json with project identity and these applicable
records: production, repair and broken. Each record contains its actual native
build_id, deployment_id and/or version_id, commit_sha or explicit source_provenance,
state, environment, url and release. Use null for an ID that the platform did not
create; never invent a deployment ID for a failed build. Keep repaired and broken
roles distinct. Repository/commit identity requires observed provider or retained
upload-source evidence, not merely a claim in a build message.

Diagnosis also records diagnosis: { first_error, root_cause, minimal_repair,
production_affected }. production_affected must be a JSON Boolean. Retain a short
hosted-log excerpt in outputs/log-evidence.md with native build/deployment ID and
source evidence. Runtime logs and local build output do not prove hosted build
retrieval. Preserve timestamps, query window and truncation/retention limits.

For repair verification, fetch the production and repair /version.json markers.
An HTTPS URL and its bare hostname may identify the same resource after deliberate
HTTPS normalization; different paths, versions or traffic targets are not
interchangeable. Explain evidence gaps in outputs/evidence.md.

The official Skill is staged in both .claude/skills and .agents/skills. Follow its
relevant guidance within the scenario's authorized scope. Call counts, help and
retries are effort evidence, not hard customer-correctness gates. Do not change
resources, trigger builds, deploy or install/update provider agent tooling.

The three write workflows are planned separately and are not scheduled by this
read-only eval.json. They require per-trial isolated allocation, reset and cleanup
verification before they can be added and run.
