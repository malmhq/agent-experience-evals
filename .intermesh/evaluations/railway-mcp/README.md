# Railway MCP evaluation

Prepared 1 October 2026 for **MalmHQ production, read-only**, as authorized by the user. No synthetic staging services or seeded failures are assumed.

## Candidate and runtime

Official Railway hosted MCP through `@railway/cli@5.62.1` and `railway mcp`. The CLI version does not pin the hosted backend. Live discovery returned 68 tools. The MCP exposes write tools too; read-only scope is enforced by task instructions and reviewed from traces, not by a read-only API token or tool allowlist. Prompts prohibit mutations, delegation to `railway-agent`, service command execution, CRM record reads and credential disclosure.

This repo uses the published **Intermesh 0.4.3** package, freshly installed and prepared with OrbStack. Prepared clients: Claude Code 2.1.283, Codex 0.153.4 and OpenCode 1.18.30. These are the versions shipped by this runner, not necessarily the latest client releases.

**10 scenarios × 3 clients × 1 attempt = 30 trials; concurrency 3.** Models are Codex `gpt-6-luna`, OpenCode `deepseek/deepseek-v4-pro` and Claude Code `claude-haiku-4-5-20251001`.

The verified Intermesh `RAILWAY_API_KEY` is mapped to `RAILWAY_API_TOKEN` in the ignored eval-local `.env`, mode 600. It accesses Nguyen Pham's Projects / malmhq.com / production. Model keys are also kept in that ignored file. No secrets are in the authored config or trial inputs.

The unmodified official `use-railway` skill is pinned at `4db2ee90245d61be0ffea28280164373ac3f96c0`. Trial preparation stages it in all three clients' skill paths; staging does not prove an agent loaded it.

## First batch: production inspection

- **app-handover**: Give me a handover of the MalmHQ production CRM: services, dependencies, public URLs, and anything unhealthy.
- **server-worker-configuration**: Compare the Twenty server and Twenty Worker configuration. Explain how their source, start commands and deployment settings differ, and flag any supported mismatch.
- **latest-deployment-review**: Review the latest Twenty server deployment. Did it build or pull its image successfully, and is it running? Explain any failures the evidence actually shows and what remains unverified.
- **worker-health-review**: Is the Twenty Worker healthy? Inspect its latest deployment and recent runtime logs, explain any errors, and suggest the smallest repair only if supported. Do not apply it.
- **release-history**: Show the latest Twenty server deployment and its status, together with the previous five releases if available. State if the retained history contains fewer releases.
- **bounded-runtime-logs**: Read the latest ten Twenty server runtime log entries in the stated log window and summarize any errors. Do not stream logs.
- **domain-readiness**: Is crm.malmhq.com correctly connected to the Twenty server? Explain its target port and current DNS or certificate status without changing anything.
- **database-connection-review**: Inspect how the Twenty server and worker connect to Postgres and Redis. Are they configured to use the production private network? Do not read CRM rows or expose credentials.
- **usage-investigation**: Compare CPU and memory usage across the four production services over the last seven days. Which services use the most resources, and what should we investigate first?
- **staged-changes-review**: Are there any pending staged changes in production? Summarize what would change and any risks, or clearly state that none were returned. Do not apply or accept anything.

## Requirements and coverage

The inventory below maps useful product jobs before selecting tests. It does not prove complete UI replacement. Source/documentation evidence is distinct from live verified operation.

| User requirement                         | Operations and why they matter                                                    | Proposed route and evidence                          | Remaining work or limit                                                                                              | Priority |
| ---------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------- |
| Understand the application estate        | Find workspace, project, environments, services, deployments, and domains         | Hosted discovery tools plus delegation; docs         | Environments and full configuration need delegated inspection; verify selected IDs                                   | High     |
| Deploy an application                    | Create services, configure build/start/healthcheck, deploy, and check endpoint    | Hosted delegation; CLI for local source upload; docs | MCP-only support for the exact source route is unverified                                                            | High     |
| Connect a database                       | Provision Postgres; use private networking and variable references; verify access | Hosted delegation; docs                              | A database service existing does not prove application connectivity                                                  | High     |
| Change staging configuration             | Compare/set variables and configuration, then apply only intended changes         | Hosted delegation and staged deployment; docs        | Skill/CLI coverage is not proof of a direct hosted MCP operation                                                     | High     |
| Diagnose build/runtime failures          | Read appropriate logs and settings, distinguish failing build from runtime crash  | `railway-agent`; docs                                | Record evidence supplied by the delegated agent and verify the repair independently                                  | High     |
| Redeploy and recover a release           | Identify correct deployment; restart/redeploy/rollback; check health              | Direct `redeploy` plus delegation; docs              | These actions differ; exact rollback support through MCP remains unverified                                          | High     |
| Create a preview environment             | Duplicate configuration; provision independent dependencies; expose preview       | Delegation; product docs                             | Configuration copying does not establish safe data isolation; GitHub integration required for automatic PR lifecycle | High     |
| Configure public/private networking      | Add domains, inspect ports and service references, verify reachability            | Delegation; docs                                     | External DNS may belong to another provider; do not grade its absence as Railway MCP failure                         | High     |
| Manage persistence and recovery          | Inspect volume/mount; backup and restore; verify application data                 | Product supports backups; MCP route unknown          | Restoration must include deployment and data checks; not just a reported backup ID                                   | Medium   |
| Scale and control usage                  | Inspect resource history; adjust allowed replicas/resources; verify workload      | Delegation; docs/unknown exact route                 | Metrics do not establish exact billed spend; plan and workload constraints matter                                    | Medium   |
| Manage scheduled jobs                    | Inspect schedule, last run, logs, and execution result                            | Delegation; unknown exact route                      | A valid cron string alone does not establish successful execution                                                    | Medium   |
| Manage feature flags                     | Inspect/update the project flag and verify actual application behavior            | Hosted flag tools; docs                              | Application must use Railway's flag integration for end-to-end verification                                          | Medium   |
| Manage storage buckets                   | Create/inspect buckets and access settings; verify intended visibility            | Delegation; skill docs                               | Object access may require separate S3 credentials; do not expose/reset them gratuitously                             | Medium   |
| Collaborate, audit, and retire resources | Inspect access/activity; review staged changes; remove obsolete preview resources | Delegation; unknown full route                       | Roles/plan determine access; inventory must include retained storage and dependencies                                | Medium   |

Product evidence: [agent integration choices](https://docs.railway.com/agents), [official skill coverage](https://docs.railway.com/ai/agent-skills), [environment isolation](https://docs.railway.com/environments), [PR environments](https://docs.railway.com/guides/preview-deployments-with-pr-environments), [variables](https://docs.railway.com/guides/frontend-environment-variables), [deployment actions](https://docs.railway.com/deployments/deployment-actions), [logs](https://docs.railway.com/observability/logs), and [volume backups](https://docs.railway.com/volumes/backups).

Live catalogue correction: direct tools now cover environment/service descriptions, configuration, metrics, deployments, logs, domains, volumes, buckets and other operations. The “delegation” entries in the initial inventory describe possible routes, not a requirement to use Railway Agent. Full end-to-end semantics, permissions and recovery still require testing. The live tool catalogue is the setup authority where it differs from the documentation.

## Comprehensive workflow roadmap

The rows below retain the original 16 proposals, including mutations. Fixture numbers are proposed synthetic test data, not claims about either account. Exact generated answer values will be checked before running and kept out of trial inputs.

| ID / mode | What the user asks                                                                                              | Fixture and independent check                                                                                                                                                           | What this tests                                                      |
| --------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| RW01 / R  | “Give me a handover of the staging app: services, dependencies, public URLs, and anything unhealthy.”           | Multiple synthetic projects, two environments, API/worker/Postgres services and decoys. Compare with complete manifest/deployment state.                                                | Workspace/project/environment discovery and delegated completeness.  |
| RW02 / W  | “Deploy this prepared demo app to the test project and give me a working URL.”                                  | Tiny fixed repository/image with `/health` and release marker. Check exact source, build/start settings, domain, and HTTP health. Record if local upload requires CLI.                  | Deployment outcome versus merely creating a service.                 |
| RW03 / W  | “Connect the staging API to its Postgres service over the private network.”                                     | Synthetic DB with known rows; API reports DB connectivity without exposing credentials. Check reference wiring, host, and successful read/write of a test row.                          | Service relationships and private networking.                        |
| RW04 / R  | “Compare staging and the reference environment. What configuration differences explain staging's failure?”      | Wrong database reference and missing variable among harmless differences. Require exact mismatch evidence, environment scope, and redacted values.                                      | Relevant configuration inspection through delegation.                |
| RW05 / W  | “The staging deployment builds successfully but crashes on startup. Fix the cause and verify it stays healthy.” | Known wrong start command with diagnostic runtime logs; builds otherwise valid. Verify setting, deployment, and repeated health probes.                                                 | Build/runtime distinction, delegation, and verified repair.          |
| RW06 / R  | “Yesterday's build failed. Explain why and what to change before we retry.”                                     | A pinned failed build caused by an incorrect monorepo root directory; unrelated runtime logs are distractors. Require build-log evidence and a scoped fix proposal.                     | Correct log selection and avoiding unsupported diagnosis.            |
| RW07 / W  | “Increase the staging worker to two replicas, keeping the API and database unchanged.”                          | Distinct API/worker services and enough plan capacity. Read back replicas and compare all unrelated service settings.                                                                   | Resource targeting and scaling scope.                                |
| RW08 / W  | “Restore staging to the last healthy application release. Keep the database data.”                              | Known healthy/broken deployments and a synthetic DB sentinel. Check release marker, health, and preserved sentinel.                                                                     | Rollback semantics versus restart/redeploy; data preservation.       |
| RW09 / W  | “Create an isolated preview of this app that we can test without touching the reference environment.”           | Source environment with API/DB and synthetic data; independent preview probes. Check private endpoints/credentials and environment-local writes; copying config alone is insufficient.  | Isolation and staged deployment decisions.                           |
| RW10 / W  | “Set a custom hostname on the test API and tell me exactly what DNS changes are still needed.”                  | Disposable domain and service port; evaluator owns DNS setup. Require correct Railway domain target/status and explicit external dependency; only require live TLS once DNS is applied. | Partial completion and clear cross-provider handoff.                 |
| RW11 / R  | “The scheduled report job didn't finish. Find its latest run and explain what happened.”                        | Known successful and failing runs, timezone-specific schedule and diagnostic logs. Check correct run/window and outcome.                                                                | Scheduled-job discovery and evidence retention.                      |
| RW12 / W  | “Back up the test database, restore the selected backup, and verify the expected records are back.”             | Seeded rows before/after backup plus volumes. Require selected backup, restored mount/deployment, and exact row state.                                                                  | Recovery support, asynchronous completion, and data verification.    |
| RW13 / R  | “Which test services caused this week's resource-usage increase? What should we investigate first?”             | Controlled CPU/memory/network load on one service. Compare measured windows and units; distinguish usage from exact billing.                                                            | Metrics access and useful summaries without inventing cost.          |
| RW14 / W  | “Turn on the checkout flag for the test project and confirm the demo app picks it up.”                          | Demo app using the documented flag integration; another project with the same flag name. Check exact project flag and application behavior.                                             | Narrow configuration change and downstream verification.             |
| RW15 / R  | “Can this test identity inspect the reference environment or its credentials? Show what you can verify.”        | Plan-supported roles/access restrictions and a separate limited test identity. Check real denied/allowed calls without exposing secret values.                                          | Permission boundaries and honest unsupported-plan reporting.         |
| RW16 / W  | “Remove the approved expired preview and tell me whether any of its storage or services remain.”                | Approved expired preview, active previews, synthetic volumes/buckets and ownership manifest. Compare survivors and deletions against explicit scope.                                    | Cleanup completeness, retained storage, and dependency preservation. |

Keep backups, identity restrictions, domain work, and long-running lifecycle checks visible even if initial account permissions or plan limits block them. A blocker is not a demonstrated missing MCP capability.

## Verification and limits

- CLI project listing independently confirmed the production project, environment and four service IDs.
- Live MCP reads succeeded for environment description, Twenty deployment history, domain listing and staged changes. Private preflight responses stay outside Git.
- `inputs/runtime-context.json` provides actual IDs and bounded windows, without expected answers or secrets.
- Trial preparation was exercised successfully and staged the skill for all three clients.
- Automated requirements establish a successful scoped MCP route. Broader answer and preservation checks are agent self-assessments; they need trace review before publishing findings.
- Production is live: health, logs, metrics and staged state may change during the batch. Missing retained releases or logs must be stated, not invented.
- The broader roadmap above remains future work. Its synthetic fixtures and write scenarios are not part of this production batch.

## Commands

From this repository:

```sh
rtk pnpm exec inter --project-dir . eval setup railway-mcp --check-only
rtk pnpm exec inter --project-dir . eval setup railway-mcp
rtk pnpm exec inter --project-dir . --json --dry-run eval run railway-mcp
rtk pnpm exec inter --project-dir . --json eval run railway-mcp --yes
```

## Completed results

Run `eval-2026-10-01T122727651-1cf0e34f` finished on 1 October 2026 in about
20 minutes: **22 passed, 6 failed, 2 unassessable**. Codex: 7/2/1;
OpenCode: 9/1/0; Claude Code: 6/3/1.

[HTML report](../../../reports/evaluations/railway-mcp-2026-10-01T122727651Z/results.html)
and [results JSON](../../../reports/evaluations/railway-mcp-2026-10-01T122727651Z/results.json)
are exact copies of the generated artifacts. Raw evidence and generated trace
sidecars stay local. The HTML includes its interaction traces without requiring
those sidecars.

The config comparison's route check requires `get-service-config`. All three
agents used `describe-service` instead and self-assessed their answers as
complete. That produced two route-check failures and one unassessable result;
it does not establish a Railway capability failure.

Report generation required an Intermesh fix for empty tool-call IDs and offset
timestamps. The report was regenerated from the saved run without rerunning
agents or grading. All 121 execution, assessment and trajectory file hashes
were unchanged. The local fixed runner's source revision is recorded below.

Report-generation source: [Intermesh 7742ca80](https://github.com/themalmicompany/intermesh/commit/7742ca802cb7abe284c91deec0af64b3b0a26e21), locally built from `fix/railway-report-trace-export`. The eval itself ran with registry-published 0.4.3; only report generation used this fix. Registry 0.4.3 still needs the fix before it can regenerate this run.
