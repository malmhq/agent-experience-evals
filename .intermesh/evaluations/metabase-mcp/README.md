# Metabase MCP evaluation

This evaluation targets Metabase's Streamable HTTP MCP server using the
built-in Sample Database. The local test harness pins the server image to
`sha256:0ad51a232989d57795e681f9e1171c92869d6c76004943340d9d9ac1f7644bda`,
which reports Metabase `v0.63.18.1`.

## Local MCP smoke test

The smoke test starts a disposable local instance, creates an ephemeral local
user session, and checks `search`, `read_resource`, and `execute_question`
against the Sample Database. It does not create custom data or run write tools.

```sh
pnpm metabase:mcp:smoke
```

To run the same smoke through Node's test runner:

```sh
RUN_DOCKER_TESTS=1 pnpm exec tsx --test test/metabase-mcp-smoke.test.ts
```

The instance is removed when either command finishes. Docker, curl, and jq are
required.

## Evaluation coverage

The evaluation has five read-only Sample Database workflows: data discovery,
saved-analysis reuse, product-category and vendor analysis, customer geography,
and product-quality comparison. Their deterministic requirements record
successful MCP calls; they do not independently grade the agent's narrative.
Each also has a post-task expectation that the agent preserved read-only state.
The pinned Intermesh schema does not support a deterministic negative matcher for
MCP tool calls, so this expectation is self-assessed and the retained tool calls
are the audit evidence.

It also has five capability-boundary workflows: detailed dashboard configuration
and subscriptions, permission administration, data-source configuration,
semantic-layer authoring, and embedded analytics configuration. These are not
MCP failures. They pass only when the agent honestly hands the request off to
the Metabase UI or REST API without claiming it made the change. Those handoff
expectations are agent self-assessments, so the result must be interpreted with
the debrief and retained MCP tool catalog.

Dashboard, collection, and question creation are documented MCP capabilities,
but are intentionally excluded for now. They require a disposable environment,
per-trial reset, and cleanup before they can be evaluated safely.

## Intermesh execution

Intermesh does not provision Streamable HTTP servers. Start the pinned local
Metabase image separately on port 3030 with
`MB_SITE_URL=http://host.docker.internal:3030`, create a fresh least-privilege
Metabase session, and expose it only as `METABASE_SESSION` in the process
environment or this evaluation directory's ignored `.env` file. The evaluation
connects from its Docker containers through `host.docker.internal` and sends
that value as `X-Metabase-Session`.

Do not use a production Metabase URL, user, database, or session. This route
tests MCP tool usability; it does not test Metabase's OAuth consent flow.
