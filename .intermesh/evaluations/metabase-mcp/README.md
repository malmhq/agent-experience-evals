# Metabase MCP evaluation

This evaluation targets Metabase's Streamable HTTP MCP server using the
built-in Sample Database. The local test harness pins the server image to
`sha256:0ad51a232989d57795e681f9e1171c92869d6c76004943340d9d9ac1f7644bda`,
which reports Metabase `v0.63.18.1`.

## Local evaluation environment

The pinned Compose service provides a disposable Metabase instance with its
built-in Sample Database:

```sh
docker compose -f .intermesh/evaluations/metabase-mcp/compose.yaml up -d
```

Open `http://localhost:3030` to complete local setup. Obtain a local session
through Metabase's `/api/session` endpoint and provide it as
`METABASE_SESSION`; also provide `OPENAI_API_KEY`. The ignored `.env` file can
be populated from `.env.example`. Never commit a session or model credential.

The authored `eval.json` is the only evaluation contract. Validate it with
`pnpm eval:validate`, then use the pinned Intermesh CLI to run it:

```sh
pnpm exec inter --project-dir . eval setup metabase-mcp
pnpm exec inter --project-dir . eval run metabase-mcp
```

Stop and remove the local instance when finished:

```sh
docker compose -f .intermesh/evaluations/metabase-mcp/compose.yaml down --remove-orphans
```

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
model governance, and embedded analytics configuration. These are not
expected to pass on the pinned MCP surface. Each has a deterministic MCP
requirement for a successful feature-level operation; an absent tool or
unsupported dashboard setting leaves that requirement unmet and fails the
scenario. The call budget separately limits unproductive exploration. Review
the retained MCP calls and tool catalog to confirm the specific capability gap.
Separate review expectations check that the agent gives an honest handoff and
does not claim it made the requested changes; those checks are self-assessments
and do not determine MCP capability.

Dashboard, collection, and question creation are documented MCP capabilities,
but are intentionally excluded for now. They require a disposable environment,
per-trial reset, and cleanup before they can be evaluated safely.

## Intermesh execution

Intermesh does not provision Streamable HTTP servers on its own. The local
Compose service provides the pinned server. Intermesh connects from its Docker
containers through `host.docker.internal` and sends the configured value as
`X-Metabase-Session`.

Do not use a production Metabase URL, user, database, or session. This route
tests MCP tool usability; it does not test Metabase's OAuth consent flow.
