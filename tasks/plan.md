# Implementation Plan: Metabase MCP Evaluation

## Overview

Create a reproducible Intermesh evaluation for Metabase's Streamable HTTP MCP
server, starting with the permission-scoped, read-only discovery and query
workflow. The candidate is Metabase `v0.63.18`, pinned to commit
`2ba2485c78d7e00a9a25f82c00fc201da71590c4`. The current first-release scope
excludes every documented write/delete tool and `execute_sql`.

The local authentication probe used the immutable image
`metabase/metabase@sha256:0ad51a232989d57795e681f9e1171c92869d6c76004943340d9d9ac1f7644bda`,
which reported application version `v0.63.18.1`. The `.x` Docker tag is only a
discovery aid and must not be used by the evaluation harness.

## Evidence and scope

- Metabase serves MCP at `/api/metabase-mcp` using Streamable HTTP.
- The documented read-only tools are `search`, `read_resource`, `construct_query`,
  `execute_query`, and `query`; their responses are permission-scoped to the
  connecting person.
- Metabase documents OAuth 2.0 for MCP clients, but its MCP handler also accepts
  an authenticated Metabase session. A local v0.63.18.1 probe completed
  `initialize` and `tools/list` with `X-Metabase-Session` (both HTTP 200).
- A fresh self-hosted instance seeds Metabase's built-in Sample Database. Its
  `ORDERS` table was found with `search`, read successfully through
  `read_resource` at `metabase://table/2`, and the pre-seeded "Total orders by
  product category" question executed successfully through `execute_question`.
- The pinned Intermesh CLI supports this custom header through its HTTP
  credential proxy; it cannot complete OAuth login or refresh. Do not place a
  session token, endpoint credential, or production instance URL in Git.

## Architecture decisions

- Use the sole authored contract at
  `.intermesh/evaluations/metabase-mcp/eval.json`; do not add a second schema.
- Pin the server image digest in the local harness and record the source commit
  in this plan. Intermesh's HTTP MCP contract intentionally has no `source`
  field, so do not add a parallel identity schema or use a floating Docker tag.
- Evaluate the agent's use of the MCP interface, not a locally cloned Metabase
  checkout. The server is a remote Streamable HTTP interface.
- Host a disposable Metabase instance pinned by immutable image digest outside
  Intermesh for the run. From Intermesh Docker containers, address it as
  `http://host.docker.internal:<port>/api/metabase-mcp`; set `MB_SITE_URL` to
  the same reachable base URL.
- Authenticate the local test endpoint with an evaluation-specific,
  least-privilege Metabase session via `X-Metabase-Session`. This preserves
  Metabase authentication but does not evaluate the OAuth consent experience.
  Create a fresh session before every evaluation run and keep it in an
  evaluation-local ignored environment file or process environment.
- Use the built-in Sample Database for v1 rather than generating custom data.
  Scenarios may name stable entities such as `Orders`, but must assert tool
  success and structural response evidence—not time-sensitive row values or
  generated numeric totals.
- Start read-only. A later write scenario needs a disposable environment, a
  reset before each trial, and documented cleanup.

## Task list

### Phase 1: Execution boundary

- [ ] Task 1: Provision a disposable Metabase MCP endpoint and an
      evaluation-specific session.
  - Acceptance criteria: the endpoint is reachable through Streamable HTTP and
    runs from the pinned immutable image digest;
    `MB_SITE_URL` is reachable from the Intermesh Docker network; a
    least-privilege test user receives a fresh `X-Metabase-Session` token;
    the built-in Sample Database is present; credentials are referenced from
    the evaluation-local environment and never
    committed; the user cannot mutate production data.
  - Verification: `pnpm exec inter --project-dir . eval setup metabase-mcp
--check-only` reports a structurally valid configuration and credential
    availability. A normal setup verifies connectivity and tool discovery.
  - Dependencies: none.

### Phase 2: Read-only evaluation contract

- [ ] Task 2: Author the Streamable HTTP MCP evaluation configuration.
  - Acceptance criteria: the harness pins the Metabase server image by digest
    and this plan records source commit
    `2ba2485c78d7e00a9a25f82c00fc201da71590c4`; `eval.json` declares a
    Streamable HTTP MCP server with `X-Metabase-Session` backed by an
    environment-variable reference only; it has one Codex agent/model entry
    and conservative single-trial settings.
  - Verification: `pnpm exec inter --project-dir . eval setup metabase-mcp
--check-only` succeeds.
  - Dependencies: Task 1.

- [ ] Task 3: Add representative discovery and analysis scenarios.
  - Acceptance criteria: a discovery scenario requires successful `search` and
    `read_resource` use against the Sample Database's `Orders` table; an
    analysis scenario requires successful execution of a pre-seeded Sample
    Database question or a documented `query` alternative; neither
    accepts `create_*`, `update_*`, or `execute_sql`; each has a justified call
    budget that leaves room for discovery and recovery.
  - Verification: `pnpm eval:validate` succeeds, then a manually authorized
    evaluation run produces retained Intermesh evidence for every requirement.
  - Dependencies: Task 2.

### Checkpoint: read-only contract

- [ ] `pnpm check` passes.
- [ ] `pnpm eval:validate` passes.
- [ ] Review prompts and requirements together to confirm that the checks do not
      prescribe a tool sequence unnecessarily or assert final-answer correctness
      that retained MCP evidence cannot prove.

### Phase 3: Optional mutation expansion

- [ ] Task 4: Design a separately isolated create/update scenario only after
      the read-only evaluation is proven.
  - Acceptance criteria: every trial gets a resettable namespace or instance;
    the configuration documents cleanup; the scenario asserts only its own
    fixture state.
  - Verification: run the trial twice with independent reset evidence, then
    validate the authored configuration.
  - Dependencies: completed read-only checkpoint and an explicitly approved
    disposable environment.

## Risks and mitigations

| Risk                                                                             | Impact | Mitigation                                                                                                                                        |
| -------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| OAuth is the documented MCP authentication flow, but Intermesh cannot run OAuth. | Medium | Evaluate direct MCP tools with a fresh least-privilege local session header; separately test OAuth manually if consent-flow coverage is required. |
| MCP responses depend on data and permissions.                                    | High   | Use stable seeded fixtures and a least-privilege evaluation user; assert tool calls and structural response evidence, not production facts.       |
| Write tools and raw SQL can mutate data.                                         | High   | Exclude them from v1; add only with per-trial reset and cleanup.                                                                                  |
| Inline charts are client-dependent.                                              | Medium | Exclude visualization/drill-through from v1; focus on text/structured read tools.                                                                 |

## Open question

Should v1 score only MCP tool usability, or should it also cover the separate
OAuth consent experience manually? The static local session route exercises the
former but intentionally not the latter.
