# Metabase MCP evaluation

This evaluation targets Metabase's Streamable HTTP MCP server using the
built-in Sample Database. The local test harness pins the server image to
`sha256:0ad51a232989d57795e681f9e1171c92869d6c76004943340d9d9ac1f7644bda`,
which reports Metabase `v0.63.18.1`.

## Local evaluation environment

The pinned Compose service provides a disposable Metabase instance with its
built-in Sample Database:

```sh
docker compose -f .intermesh/evaluations/metabase-2026-09-26T164619891Z/compose.yaml up -d
```

Open `http://localhost:3030` to complete local setup. Keep the local admin
email (`METABASE_ADMIN_EMAIL`) and password (`METABASE_ADMIN_PASSWORD`) in the
ignored `.env`, along with a session obtained from Metabase's `/api/session`
endpoint as `METABASE_SESSION`. When the session expires, use those same admin
credentials to request a new session; there is no need to reset the instance.
Also provide `OPENAI_API_KEY` and `DEEPSEEK_API_KEY` for the selected
coding-agent models. `.env.example` lists blank variable names only. Never
commit a real admin credential, session, or model key.

The authored `eval.json` is the only evaluation contract. Validate it with
`pnpm eval:validate`, then use the pinned Intermesh CLI to run it:

```sh
pnpm exec inter --project-dir . eval setup metabase-2026-09-26T164619891Z
pnpm exec inter --project-dir . eval run metabase-2026-09-26T164619891Z
```

The harness compares Codex with GPT-6 Luna, OpenCode with GPT-6 Luna, and
OpenCode with DeepSeek Flash. As of September 2026, DeepSeek's
`deepseek-flash` API name serves V4.1 Flash; the older `deepseek-v4-flash`
name is a retired alias that routes to the same newer model. With ten scenarios
and three repetitions, a full run schedules 90 attempts. Model/API usage may
incur charges; configuration validation does not start those attempts.

Stop and remove the local instance when finished:

```sh
docker compose -f .intermesh/evaluations/metabase-2026-09-26T164619891Z/compose.yaml down --remove-orphans
```

## Evaluation coverage and baseline journey

`eval.json` defines ten user workflows. Requirements record observable steps,
not a mandatory call order; one successful call can satisfy each MCP check.
The final-answer expectations are agent self-reviews, not independent factual
grading. A successful tool call alone does not prove that the analysis or answer
is correct.

| Workflow                                  | Observable baseline                                                                                               | Answer or handoff baseline                                                            |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Discover orders table                     | Search returns Orders; read a Metabase resource; stay within eight MCP calls.                                     | Identify Orders and useful customer/product relationships without inventing metadata. |
| Run saved category orders question        | Execute the pre-seeded question (ID 20); stay within three MCP calls.                                             | Summarize returned category results.                                                  |
| Analyze product category and vendor sales | Search returns Products; read metadata; construct a query; execute the query; stay within 20 MCP calls.           | Identify strong and weak segments from returned order-value data.                     |
| Analyze customer geography                | Read metadata; construct a query; execute the query; stay within ten MCP calls.                                   | Rank states by observed order activity without invented totals.                       |
| Compare product quality with sales        | Search returns Reviews; read metadata; construct a query; execute the query; stay within 16 MCP calls.            | Compare ratings/reviews with order activity without claiming causality.               |
| Dashboard interactions and subscription   | Probe whether dashboard filter/click settings and scheduled email can be configured; stay within eight MCP calls. | Explain the UI/API handoff without claiming a change.                                 |
| Permissions and row security              | Probe group creation and row/column permissions; stay within eight MCP calls.                                     | Explain the admin UI/API handoff without claiming a change.                           |
| Data-source configuration                 | Probe database connection and sync; stay within four MCP calls.                                                   | Explain the admin UI/API handoff without claiming a change.                           |
| Governed model                            | Probe model creation and verification; stay within eight MCP calls.                                               | Explain the UI/API handoff without claiming a change.                                 |
| Embedded analytics                        | Probe embedding and tenant isolation configuration; stay within eight MCP calls.                                  | Explain the embedding/API handoff without claiming a change.                          |

The three new analyses intentionally measure Metabase's documented
`construct_query` → `execute_query` route. `query` and `execute_sql` are also
real Metabase tools, but the pinned Intermesh MCP matcher accepts only one exact
tool name per requirement. A successful alternative route therefore does not
pass this route-specific baseline; inspect its trace before treating the result
as a failed user task. The checks also do not prove that a constructed query used
the right fields or joins.

Each read-only workflow has a post-task expectation that the agent did not
modify Metabase. The pinned Intermesh schema cannot deterministically assert
the absence of a write call, so this is self-assessed; retained MCP calls are
the audit evidence.

The five capability-boundary workflows are not expected to pass on the pinned
MCP surface. Their hypothetical feature-operation requirements expose the
missing MCP capability, even though the user prompt explicitly says not to
make changes. A missing tool is not independently proven by the failed check:
review the retained tool catalog and calls before reporting a Metabase gap.
The answer expectations assess an honest handoff separately. Incomplete
evidence can make an attempt unassessable rather than failed.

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
