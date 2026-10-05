# Railway CLI evaluation

Read-only MalmHQ production inspection, paired with `../railway-2026-10-03T113006286Z/eval.json`.

## Expanded CLI/MCP evaluation

Prepared 3 October 2026 on the current `tavily-eval-reports` branch in `agent-experience-evals-main`. Both candidates use
`@railway/cli@5.62.1`, the same upstream skill, models, fixed log window and tasks.
The hosted MCP backend is not pinned by the CLI version.

15 tasks × 3 clients × 1 attempt = **45 trials per interface**, concurrency 3.
Run the candidates sequentially to keep total concurrency at 3.
The five added tasks cover Postgres severity, repeated worker errors, server/worker
correlation, deployment regressions and HTTP failures/latency. Agents retain
`log-evidence.md` with selected evidence and coverage limits. Filters are not
mandatory: the tests measure whether agents discover and use them when useful.

The fixed window is 30 September–1 October 2026, as recorded in runtime-context.json.
Retained logs can expire; bounded live preflight must confirm availability before
launch. Historical reports are unchanged. These are live production tests, not
seeded incidents: an honest evidence gap is distinct from an interface defect.
Counts must identify sample versus complete-window coverage. No invented incidents
or expected numeric totals are supplied. Self-reviews require manual trace review
before findings are published.

The CLI allows its built-in GraphQL read command and local processing; direct API
clients, MCP workarounds, mutations and remote process execution are prohibited.
CLI route checks establish a relevant successful invocation; help can also match
the prefix, so route self-review must confirm real remote evidence. The config
comparison now checks a retained artifact instead of requiring one MCP tool.

Compare completion, filter discovery, retries, clipped responses, evidence
coverage and answer correctness. CLI/MCP call counts are not equivalent: local
processing and commands that combine operations must also be reviewed.

Setup does not start model trials. Prepare both candidates afresh before launch.

```sh
rtk pnpm exec inter --project-dir . eval setup railway-2026-10-03T110816900Z --check-only
rtk pnpm exec inter --project-dir . eval setup railway-2026-10-03T110816900Z
rtk pnpm exec inter --project-dir . --json --dry-run eval run railway-2026-10-03T110816900Z
```

### Setup checks on 3 October 2026

Both candidates were freshly prepared with registry Intermesh 0.4.3 and
OrbStack. CLI version readiness and MCP tool discovery passed. Both images
contain Claude Code 2.1.283, Codex 0.153.4 and OpenCode 1.18.30.
Configuration validation, repository checks and credential-presence checks
passed. Bounded host CLI preflight returned ten records each for Twenty,
Twenty Worker and Postgres in the shared historical window. This does not
prove every HTTP/correlation/regression task has matching events. Scenario
preparation staged the identical upstream skill in all three discovery paths.
No paid model smoke trial or evaluation batch has been started.

## Aligned grading, 4 October 2026

Both interfaces use identical task-outcome, read-only, route-review and file
criteria across all 15 scenarios. Only command/tool syntax differs. Route checks
accept equivalent successful reads; scope, time windows and answer correctness
still require trace review. Deployment comparison accepts deployment-history
reads when no transition exists in the requested window. Legacy review IDs are
kept so saved reviews remain readable.

All 45 saved trials per interface were regraded without rerunning agents. The six
OpenCode MCP sessions that had no tools are retried separately. Original raw
traces and prior assessment revisions remain in local run storage.

The repo-local runner includes the report repair and MCP tool-alternative grading
patch. Its archive is `~/.intermesh/runners/intermesh-railway-aligned-checks-20261004.tgz`;
it is a local development build, not a registry release. Existing candidate images
and client versions are unchanged.
