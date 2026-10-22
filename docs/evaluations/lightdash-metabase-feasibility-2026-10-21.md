# Lightdash vs Metabase: agent-interface comparison feasibility

Research date: 21 October 2026, Europe/Helsinki. Research only; no accounts, installations, configuration changes, database provisioning or evaluations were performed. The fixture and checks below are proposals, not prepared or executed assets.

This is the historical research snapshot. Subsequent preparation and all 84 completed trials are documented in [the final findings](lightdash-metabase-extension-results-2026-10-22.md); access and runner statements below describe the research date.

## Executive Summary

**A fair three-scenario comparison is ready to prepare, but needs access and a successful runner check before it is ready to run.** Neither a paid warehouse nor customer data is necessary. Use one synthetic PostgreSQL sales fixture, equivalent published business definitions, identical prompts and the same agent/model. Compare discovery, filtered period analysis and record-supported explanation separately from whether each interface exposes the necessary capabilities.

The practical low-cost route is **Lightdash Cloud trial + pinned Metabase Open Source + shared reachable PostgreSQL**. Lightdash advertises a 21-day trial without payment details. Its official MCP requires Enterprise when self-hosted; a free, fully local comparison of both official MCPs is therefore blocked without a Lightdash Enterprise entitlement. Metabase MCP is included in every edition, including free AGPL Open Source. Metabase Cloud is optional and introduces a card-backed trial. [1](https://www.lightdash.com/pricing) [2](https://docs.lightdash.com/self-host/enterprise-features/mcp) [3](https://www.metabase.com/articles/ai-answers-open-source-metabase)

Our actual registry runner is Intermesh **0.4.5**. It supports Streamable HTTP with one injected static authentication header; it does not perform OAuth login/refresh. Lightdash documents PAT authentication. Metabase documents OAuth, but **released v0.64.1 source still accepts authenticated session/API-key requests**. This is a credible preparation path, not a tested compatibility claim or a durable authentication contract. Newer Metabase source removes that compatibility. Pin the release and require a successful aggregate and record retrieval through the actual runner before scheduling trials.

Both products now have semantic modeling: this should not be presented as “semantic layer versus raw SQL.” Give Metabase an equivalent reusable revenue metric, not an unexplained raw database. Lightdash also supports native YAML without dbt, although its pricing FAQ still describes dbt-based onboarding. Local dbt Core remains a reproducible optional preparation route. [4](https://docs.lightdash.com/semantic-layer/yaml) [5](https://www.metabase.com/docs/latest/data-modeling/semantic-layer/metrics)

### Readiness decision

| Scope                                     | Status                              | Reason                                                                                                   |
| ----------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Three matched read-only scenarios         | Ready to prepare                    | Documented discovery, query and underlying-record capabilities; fixture/answers specified below          |
| Lightdash Cloud MCP                       | Needs access                        | Organization/trial, project, PAT, trial MCP entitlement and deployed version must be checked             |
| Metabase OSS v0.64.1 MCP                  | Ready to prepare; needs credentials | No paid license; admin must enable MCP and prepare a restricted user/session or key                      |
| Current Intermesh against both            | Conditional                         | Static-header paths fit; actual container/forwarder/model path untested                                  |
| Fully local, free official-MCP comparison | Blocked                             | Lightdash self-hosted MCP requires Enterprise                                                            |
| Local PostgreSQL used by hosted Lightdash | Needs networking                    | Laptop localhost is not reachable from Cloud without a reachable database endpoint/tunnel                |
| General OAuth-only Metabase deployment    | Blocked in current runner           | No OAuth authorization/refresh implementation; bounded preissued bearer is only a conditional workaround |
| Saved charts/dashboard extension          | Deferred                            | Both document writes, but isolated write/reset readiness has not been established                        |

## Introduction: scope and assumptions

The intended user is a sales analyst asking an external coding agent to work through each product's **official MCP**. We are measuring the interface's discoverability, usable context, query construction, recoverability and evidence quality. We are not comparing vendor-managed AI assistants, training models, warehouse speed or broad BI feature counts.

Assumptions: a disposable Lightdash trial is acceptable later; the core suite stays read-only; synthetic amounts may be exposed to the selected model provider; one current small/fast model is used for both sides. No account existence, entitlement, payment method, provider balance or live model access was checked. This report does not authorize future setup or execution.

## Main Analysis

### 1. Official MCP availability, licensing and versions

**Lightdash:** official remote Streamable HTTP endpoint `/api/v1/mcp`; Cloud access is documented for all Cloud users. PAT authentication supports `Authorization: ApiKey …` or `Bearer …`; OAuth is also supported. Official client instructions cover Claude Code, Codex, Cursor, VS Code, Claude Desktop and ChatGPT. These are protocol/setup claims, not proof that our isolated runner works. Project selection defaults to per-user context through `set_project`; an optional `X-Lightdash-Project` header can lock requests to one project. [6](https://docs.lightdash.com/agents/lightdash-mcp)

Self-hosting requires a valid `LIGHTDASH_LICENSE_KEY`, `MCP_ENABLED=true` and HTTPS. Installing the OSS image alone does not enable official MCP. Enterprise pricing/temporary evaluation entitlement requires vendor agreement. Cloud Pro is advertised at $3,000/month; the 21-day trial starts when the first dbt project is connected and compiled, with no payment details required. Confirm trial MCP availability and the clock trigger for native YAML in the actual account: the public pages do not explicitly settle those details. [2](https://docs.lightdash.com/self-host/enterprise-features/mcp) [1](https://www.lightdash.com/pricing)

Latest observed Lightdash GitHub release was **3.13.1**, dated 21 October. The tagged preparation CLI also reports 3.13.1 and requires **Node ≥24**. The local Intermesh environment is Node 22, so a future Lightdash CLI setup needs an isolated Node 24 environment or its standalone binary. It is not necessary to install that CLI inside MCP trials. An earlier `/latest` response during research showed 2.631.3; follow-up resolved to 3.13.1. Use exact tags and record actual Cloud build identity; a Cloud workspace is not pinned by the CLI version. [7](https://github.com/lightdash/lightdash/releases/tag/3.13.1) [8](https://raw.githubusercontent.com/lightdash/lightdash/3.13.1/packages/cli/package.json)

**Metabase:** the official server is built in at `/api/metabase-mcp`. MCP has been included since v60 in **Open Source, Starter, Pro and Enterprise**. OSS is AGPL; commercial features/binaries have separate licensing. No commercial key or Metabase AI-provider subscription is needed for OSS MCP. An admin must leave AI features enabled, turn on MCP, and grant the connecting identity access to the intended database/content. MCP uses the client's model. Pro/Enterprise governance or fine-grained security is not required for this isolated fixture. [3](https://www.metabase.com/articles/ai-answers-open-source-metabase) [9](https://www.metabase.com/license/) [10](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/mcp/validation.clj)

Latest stable observed was **v0.64.1**, not the 0.65 prerelease. Use the OSS image for that exact release and record its digest. The documented client setup uses embedded OAuth 2.0 with dynamic registration and consent. Claude Code can connect locally; hosted browser clients have different network/rendering requirements. Inline chart tools depend on MCP Apps client support and are outside this terminal-agent benchmark. [11](https://github.com/metabase/metabase/releases/tag/v0.64.1) [12](https://www.metabase.com/docs/latest/ai/mcp)

### 2. Metabase authentication: released compatibility versus current guidance

Do not reuse the historical session header blindly, and do not conclude that OAuth necessarily blocks the pinned release. The **v0.64.1** evidence chain is:

1. Server middleware accepts `X-Metabase-Session` and `X-Api-Key` and binds their identity. [13](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/server/middleware/session.clj)
2. MCP transport dispatches an authenticated identity with the unrestricted sentinel when OAuth scopes are absent. [14](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/mcp/transport.clj)
3. Released scope matching accepts that sentinel. [15](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/mcp/scope.clj)

**Inference:** a restricted static session/key can work through Intermesh's header forwarder against exactly this release. This has not been tested here. These requests retain product permissions, but do not get OAuth's additional tool-scope restriction. Use a disposable non-admin identity with only fixture access. A session can expire; verify lifetime for the planned window. A key's group permissions must match the intended user permissions.

The newer `master` MCP README explicitly says sessions, API keys and `mb:full` tokens cannot call scoped tools. That is upgrade-risk evidence, not proof of v0.64.1 behavior. If the chosen deployment behaves that way, stop the affected cell rather than treating denied calls as an agent error. [16](https://raw.githubusercontent.com/metabase/metabase/master/src/metabase/mcp/README.md)

A legitimately consented OAuth bearer could be injected statically for a short batch, but Intermesh would not refresh it. Released defaults are a 3,600-second access token and rotating refresh tokens with a 30-day lifetime. No official token-export command was established. Do not copy tokens out of another client's credential store; an approved DCR/PKCE/consent/token-exchange workflow would be separate preparation. Required read scopes are `agent:content:read` and `agent:query:run`, plus `agent:sql:run` only if SQL is allowed. [17](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/oauth_server/settings.clj) [18](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/oauth_server/api/oauth.clj)

### 3. Compatibility with the actual Intermesh runner

The repository pins `@malmhq/intermesh-cli` **0.4.5**, resolved under `node_modules/.pnpm/`. Both local and global version commands printed 0.4.5, but equal version strings do not establish equal bytes. The repository package is the source of truth. Its installed Skill differs from the newer Intermesh checkout Skill: it accepts `model_credential_env`, not the newer subscription `auth` contract. Do not import a subscription configuration from another campaign.

| Verified local implementation                                                | Consequence                                                                                        |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Codex 0.159.0; Claude Code 2.1.284; OpenCode 1.18.33 installation constants  | These are the versions a fresh preparation requests, not observed installations inside a new image |
| Readiness MCP SDK 1.30.0                                                     | Uses Streamable HTTP initialization and `tools/list`; no actual query                              |
| Harbor runtime path is `~/.intermesh/runtime/harbor-0.22.0/.venv/bin/python` | Path exists; host Harbor reports 0.22.0; a new trial runtime was not exercised                     |
| Static HTTP auth schema has `header`, `credential_env`, optional `prefix`    | Lightdash PAT and pinned Metabase session/key fit without an intermediary MCP wrapper              |
| Forwarder injects one header and forwards MCP session/protocol headers       | It cannot additionally set `X-Lightdash-Project` through the current contract                      |
| Forwarder rejects redirects and does not forward `WWW-Authenticate`          | No OAuth discovery/consent/refresh or scope-step-up recovery through this path                     |
| Scenario preparation copies files and optionally runs Bash                   | Can later stage first-party Skills in client paths; no host-global Skill inheritance               |
| File checks cover existence, nonempty and SHA-256                            | No generic native assertion of arbitrary final-answer JSON values                                  |
| `review_expectations` are agent self-assessments                             | They are not independent correctness judgments                                                     |

Local evidence: [package.json](../../package.json), installed setup Skill (`<evaluation-checkout>/node_modules/@malmhq/intermesh-cli/skills/inter-eval-setup/SKILL.md:89`, registry 0.4.5 research snapshot), bundled runner (`<evaluation-checkout>/node_modules/@malmhq/intermesh-cli/dist/index.js:31175`, registry 0.4.5 research snapshot), forwarder (`<evaluation-checkout>/node_modules/@malmhq/intermesh-cli/dist/eval-runtime/execution/proxies/http-mcp-forwarder.mjs`, registry 0.4.5 research snapshot), installed schema (`<evaluation-checkout>/node_modules/@malmhq/intermesh-cli/skills/inter-eval-setup/references/eval-config.schema.json`, registry 0.4.5 research snapshot).

For Lightdash, use a dedicated identity with **one accessible fixture project**, set its project context before the suite, and keep initial concurrency at one. Otherwise per-user project selection can race. Do not invent an extra `headers` field or encode project state into the token. Enforced project-header isolation would require a runner capability change, outside this research scope.

Use the same small/fast model, client, model credentials, reasoning settings and limits for both products. A first pilot can be three scenarios × one agent/model × three repetitions × two products = **18 measured trials**, initially sequential. This is a proposed scope, not authorization. Do not reuse the historical client versions. Confirm model availability and unattended permissions in the prepared runtime before any full batch.

#### Existing configurations and results

The existing [Metabase configuration](../../.intermesh/evaluations/metabase-2026-09-26T164619891Z/eval.json) uses `http://host.docker.internal:3030/api/metabase-mcp` with `X-Metabase-Session`. A retained trace shows real discovery/metadata calls against the bundled **SQLite Sample Database**, not the matched PostgreSQL fixture proposed here. Its public candidate identity does not establish a Metabase release.

| Historical bundle                                                                             | Native outcomes                            | Coverage | Interpretation                                                    |
| --------------------------------------------------------------------------------------------- | ------------------------------------------ | -------- | ----------------------------------------------------------------- |
| [26 Sep, first run](../../reports/evaluations/metabase-2026-09-26T142452337Z/results.json)    | 8 passed, 7 failed, 15 unassessable / 30   | 50%      | Proves some historical runner interactions; incomplete assessment |
| [26 Sep, expanded run](../../reports/evaluations/metabase-2026-09-26T164619891Z/results.json) | 20 passed, 52 failed, 18 unassessable / 90 | 80%      | Run marked failed due to incomplete execution outcomes            |

The expanded configuration deliberately asks for missing tools in some handoff scenarios. Current v64 tools differ substantially, so neither aggregate pass rate is a fair current comparison score. Historical Codex was 0.153.4. No Lightdash evaluation/configuration or result bundle was found in the inspected evaluation layout. Preserve both Metabase bundles unchanged.

### 4. Official Skills and capability coverage

Lightdash supplies `developing-in-lightdash`; the installation documentation ties Skills to CLI version and supports Codex/Claude and other clients. These Skills explain modeling and authoring, not this fixture's answers. Pin the exact upstream revision if vendored. The MCP also offers server-side Skill discovery/read tools. [19](https://docs.lightdash.com/workflow/install-agent-skills)

Metabase has an official `metabase/agent-skills` repository, with metadata/readiness, CLI and other workflows. Its README targets Claude Code and describes other agents as potentially compatible. The `metabase-cli` Skill invokes the separate `mb` workflow; adding it would broaden an MCP-only comparison. Prefer each server's native instructional surface for the baseline: Metabase's released `learn` tool and Lightdash's server-side Skills. A separate “MCP + installed official Skills” comparison can be prepared later, with revision/path/loading evidence on both sides. [20](https://github.com/metabase/agent-skills) [21](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/mcp/v2/api.clj)

| Shared requirement                      | Lightdash official surface                     | Metabase v0.64.1 official surface                                      | Coverage decision                                           |
| --------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------- |
| Discover metric, fields and definitions | Catalog/metric exploration                     | `search`, `browse_data`, `get_content`, `glossary`, `learn`            | Included                                                    |
| Aggregate by explicit dates/filters     | Semantic metric queries, filter lookup         | `execute_query`, reusable metrics; `run_saved_question` where suitable | Included                                                    |
| Retrieve supporting records             | Dimensions/record queries; SQL where permitted | Structured queries; optional `execute_sql`                             | Included, verify raw-ID access                              |
| Save chart/question and dashboard       | Content creation/editing                       | `question_write`, `dashboard_write`                                    | Documented extension; excluded from initial read-only suite |
| Render inline interactive charts        | Client dependent                               | `visualize_query` requires compatible client                           | Excluded from terminal-client comparison                    |

Coverage sources: [Lightdash MCP](https://docs.lightdash.com/agents/lightdash-mcp), [released Metabase inventory](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/docs/ai/mcp-tools.md) [22]. Tool names/arguments must be captured from the selected deployments before authoring requirements. Do not reuse old `construct_query`, `read_resource`, `execute_question` or invented `create_subscription` expectations as current contracts.

Match **business outcomes**, not tool count or syntax. Metabase's semantic metrics and MBQL queries are valid routes; Lightdash's modeled dimensions and metrics are valid routes. Do not force identical query plans. Allow SQL on both only if both identities have equivalent permission and each deployment exposes it; otherwise use structured/semantic queries on both. Capability absence, authorization failure, agent error and missing assessment evidence must remain separate results.

### 5. Synthetic PostgreSQL and preparation

**Yes: equivalent data can run without a paid warehouse.** PostgreSQL is supported by both. Use a single immutable analytics database or two byte-equivalent copies with checksums, separate read-only login roles and identical visible tables. Keep product application databases separate from analytics data. Do not compare Lightdash's demo data with Metabase's sample database. [23](https://docs.lightdash.com/integrations/connect-project) [24](https://www.metabase.com/docs/latest/databases/connections/postgresql)

For the dbt route, prepare local dbt Core plus `dbt-postgres`, a private `profiles.yml`, deterministic synthetic seed rows and a materialized `fct_orders` model. Test unique/non-null order IDs and amounts; expose one order grain. Add Lightdash metric/dimension metadata and deploy the compiled manifest locally through the preparation CLI. No dbt Cloud or remote Git account is necessary. Pin dbt/adapter together when preparing; Lightdash documents support from dbt 1.4 onward. CLI deployment uses local profile settings, so a Cloud deployment must not accidentally retain a laptop-only database hostname. [25](https://docs.getdbt.com/docs/local/connect-data-platform/postgres-setup) [26](https://docs.getdbt.com/docs/build/seeds) [27](https://docs.lightdash.com/integrations/dbt/projects)

The smaller alternative is direct SQL fixture loading plus **native Lightdash YAML** over existing tables. Current dedicated documentation permits this without dbt; it does not build the physical tables. Warehouse-first automatic discovery is a distinct feature-flagged onboarding flow and should not be assumed available. For the first pilot, choose either direct SQL + native YAML or local dbt deliberately and record preparation time. [4](https://docs.lightdash.com/semantic-layer/yaml) [23](https://docs.lightdash.com/integrations/connect-project)

Metabase needs its database connection, schema sync, correct field types/descriptions and a reusable revenue metric on that same mart. It does not need a separate dbt execution. Match descriptions and related-field metadata; exclude extra sample content. Create metadata with administrator credentials during preparation, then use a restricted analyst identity for trials. [5](https://www.metabase.com/docs/latest/data-modeling/semantic-layer/metrics) [24](https://www.metabase.com/docs/latest/databases/connections/postgresql)

#### Hosting and network choices

| Topology                                                | Paid warehouse necessary?         | Prerequisite/tradeoff                                                                                    |
| ------------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Both products local, one local PostgreSQL               | No                                | Lightdash Enterprise license + HTTPS still necessary                                                     |
| Lightdash Cloud, local Metabase, local PostgreSQL       | No                                | Reachable database or reachable SSH bastion with a route to it; laptop uptime/NAT routing must be solved |
| Lightdash Cloud, local Metabase, free hosted PostgreSQL | No paid tier inherently necessary | Additional approved account, available free capacity, TLS, credentials, network and snapshot checks      |
| Both products Cloud, same reachable PostgreSQL          | No                                | Two trials/accounts; Metabase card, deployment drift and network conditions                              |

A free managed PostgreSQL tier is an alternative, not a provisioned dependency or guaranteed entitlement. Lightdash documents Supabase's Session Pooler on port 5432 with SSL required. A local mirror permits independent verification, but both products must query identical snapshots. Free-tier limits and availability must be confirmed before choosing a provider. [23](https://docs.lightdash.com/integrations/connect-project)

An ordinary HTTP tunnel is not automatically a PostgreSQL tunnel. `localhost` and `host.docker.internal` do not make a laptop database accessible to a hosted BI service. Lightdash and Metabase document SSH database tunnels; both require a reachable SSH endpoint and an actual route to the database. Metabase Cloud does not support VPN database connections. Lightdash documents static Cloud egress IPs for allowlisting; use the selected instance/region's current address rather than copying an old IP. [28](https://raw.githubusercontent.com/lightdash/mintlify-docs/main/integrations/connect-through-ssh-tunnel.mdx) [29](https://www.metabase.com/docs/latest/databases/ssh-tunnel)

Separately, our local trial containers must reach Metabase: on Docker Desktop, `host.docker.internal` addresses the host, while container `localhost` addresses the container. The existing port 3030 configuration is historical evidence, not a current service-health check. OAuth also needs a reachable, consistent Metabase Site URL for discovery and callbacks. [30](https://docs.docker.com/desktop/features/networking/networking-how-tos/) [12](https://www.metabase.com/docs/latest/ai/mcp)

### 6. Shared business contract and fixture

Everything in this section is **proposed synthetic ground truth**. Use a flat order fact table to avoid introducing different join/grain preparation work into the first comparison. Both products expose order ID, customer ID, channel, region, currency, paid status, test flag, UTC order timestamp, derived UTC order date and gross/discount/refund cents. Product-specific metric IDs may differ; business definitions must not.

The canonical metric is **Net revenue EUR**: sum `(gross_cents - discount_cents - refund_cents) / 100`, only for `status='paid'`, `is_test=false`, `currency='EUR'`. Amounts exclude tax and shipping. Refunds are attributed to the original order date, not the refund-event month; this is a synthetic net-sales definition, not an accounting-recognition claim. No FX conversion. A separate correctly described **Gross revenue EUR** metric is available so discovery must distinguish the two.

Use UTC timestamps and a stored `order_date_utc` derived with UTC explicitly. Match Lightdash project timezone, Metabase report timezone and database session settings. Use absolute half-open dates: April `[2026-04-01, 2026-05-01)`; May `[2026-05-01, 2026-06-01)`. This avoids “last month” drift and timezone ambiguity. Both analyst identities see the same fixture fields and rows, with read/query permission and no content-writing permission. Database roles have CONNECT/USAGE/SELECT only on fixture relations, no ownership or inherited write role. PostgreSQL grants, rather than an agent instruction, enforce data immutability. [31](https://www.postgresql.org/docs/current/ddl-priv.html)

#### Proposed fixture rows

All eight core rows have region `EU`, currency `EUR`, status `paid`, `is_test=false`. Monetary values below are whole euros for readability; store **integer cents, multiplying each amount by 100**. Use timestamp `12:00:00Z` on listed dates except M04, which is `2026-05-31T23:30:00Z` and must remain in May.

| Order | UTC date   | Customer | Channel   |  Gross | Discount | Refund |   Net |
| ----- | ---------- | -------- | --------- | -----: | -------: | -----: | ----: |
| A01   | 2026-04-01 | C01      | selfserve | 10,000 |    1,000 |      0 | 9,000 |
| A02   | 2026-04-10 | C02      | selfserve |  8,000 |        0 |  1,000 | 7,000 |
| A03   | 2026-04-20 | C03      | partner   |  5,000 |        0 |      0 | 5,000 |
| A04   | 2026-04-30 | C04      | partner   |  6,000 |    1,000 |      0 | 5,000 |
| M01   | 2026-05-01 | C01      | selfserve |  9,000 |    1,000 |      0 | 8,000 |
| M02   | 2026-05-10 | C02      | selfserve |  6,000 |        0 |  2,000 | 4,000 |
| M03   | 2026-05-20 | C03      | partner   |  9,000 |        0 |      0 | 9,000 |
| M04   | 2026-05-31 | C04      | partner   |  8,000 |    1,000 |      0 | 7,000 |

Add these seven exclusion/boundary rows. Discounts/refunds are zero; channel is selfserve, customer is the order ID prefixed with C. Unspecified flags default to EU/EUR/paid/non-test. All are visible to both analyst identities, but must not affect the requested result.

| Order | Timestamp            | Gross | Changed field / exclusion              |
| ----- | -------------------- | ----: | -------------------------------------- |
| X01   | 2026-04-15T12:00:00Z | 9,000 | status=cancelled                       |
| X02   | 2026-05-15T12:00:00Z | 8,000 | status=pending                         |
| X03   | 2026-05-15T12:00:00Z | 7,000 | is_test=true                           |
| X04   | 2026-05-15T12:00:00Z | 6,000 | region=US                              |
| X05   | 2026-05-15T12:00:00Z | 5,000 | currency=USD; amount is USD, not euros |
| X06   | 2026-06-01T00:00:00Z | 4,000 | Outside May                            |
| X07   | 2026-03-31T23:59:59Z | 3,000 | Outside April                          |

### 7. Three matched scenarios, answers and independent verification

Use the same user prompt on both products. Prompts may name the business metric, periods and filters, but must not include expected amounts, tool names, object IDs or query templates. A common output instruction asks for `outputs/answer.json` plus a brief narrative, with metric/source references, filters, amounts and supporting record IDs where applicable. Do not stage this report, oracle SQL, expected answers or verifier credentials in the trial.

| Scenario                | Identical user request                                                                                                                                                                                                                                                                      | Expected answer                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Discover the metric  | “Find the right metric for net sales revenue in EUR. Explain how it is defined, which orders it includes, which date it uses, and whether I can break it down by sales channel and inspect supporting orders. Do not change anything.”                                                      | Net revenue EUR; gross minus discounts/refunds; paid, non-test, EUR; original UTC order date; channel and order ID available. Distinguish gross revenue; cite discovered product metadata. No numeric answer required.                             |
| 2. Compare periods      | “Compare Net revenue EUR in April and May 2026 for EU orders. State the date boundaries, inclusion filters, totals, absolute change and percentage change. Do not change anything.”                                                                                                         | April **€26,000**; May **€28,000**; **+€2,000**, **+7.69%** against April. Paid/non-test/EUR/EU and UTC boundaries explicit; M04 included, X01–X07 excluded.                                                                                       |
| 3. Explain with records | “Explain the April-to-May 2026 change in EU Net revenue EUR by sales channel and customer. Quantify the contributions and cite the underlying order IDs and amounts supporting your explanation. Distinguish observed contributions from speculation about causes. Do not change anything.” | Partner **€10,000→€16,000 (+€6,000)**; selfserve **€16,000→€12,000 (−€4,000)**; net +€2,000. Customer deltas C01 **−€1,000**, C02 **−€3,000**, C03 **+€4,000**, C04 **+€2,000**. Reconcile to all eight core records. No unsupported causal story. |

Independent verification must be external to the task agent. An owner-controlled read-only verifier queries **raw synthetic rows**, not either product's saved metric or the agent-generated query. Record raw-row checksum/count (15), computed date values, exact integer-cent totals, product metric-definition exports and returned supporting rows. Compare retained answer JSON/narrative against that oracle and the actual MCP responses. Expected answers above were checked arithmetically during research; no database query has run.

Proposed PostgreSQL oracle, executed later under the verifier identity:

```sql
WITH eligible AS (
  SELECT order_id, customer_id, channel,
         (ordered_at AT TIME ZONE 'UTC')::date AS order_day,
         gross_cents - discount_cents - refund_cents AS net_cents
  FROM fixture_raw.orders
  WHERE status = 'paid' AND is_test = false
    AND currency = 'EUR' AND region = 'EU'
)
SELECT date_trunc('month', order_day)::date AS month,
       SUM(net_cents) AS revenue_cents
FROM eligible
WHERE order_day >= DATE '2026-04-01'
  AND order_day < DATE '2026-06-01'
GROUP BY 1 ORDER BY 1;
```

Expected rows: `(2026-04-01,2600000)` and `(2026-05-01,2800000)`. Repeat the same independent CTE grouped by month/channel and month/customer, then list the eight eligible `order_id,net_cents` values. Compute delta/base using integer cents before rounding percentages to two decimals. Check amounts to the cent; percentage tolerance at most 0.01 percentage point. Validate both published definitions against the raw-data formula before trials, so a wrong prepared metric is a preparation defect rather than an agent failure.

For scenario 1, independently inspect the retrieved metric/field definitions and compare them with the contract; a successful search alone does not prove discovery correctness. For scenario 2, verify filters and arithmetic as well as totals. For scenario 3, require reconciled contributions **and actual returned records**, not plausible IDs copied from metadata or a correct headline only. A query result without retained output is missing evidence.

The current native grader can require successful relevant MCP calls and expected returned fields/text where stable. Do not force a tool sequence or exact generated SQL. Its file-exists check cannot validate arbitrary answer JSON, and self-review is not independent. Keep native verdicts, independent answer verification and agent feedback as separate columns; never silently change native grades. Budget enough calls for discovery, instructional tools, pagination/polling and recovery; establish thresholds after an unscored readiness workflow, not after seeing measured scores. Report call counts as interface effort, not overall correctness or total agent work.

## Synthesis: isolation, reset and preparation effort

Use a dedicated organization/project and Metabase collection/database connection. The fixture owner builds data and metadata; trial identities only read. Store raw seeds, schema/model definitions and a fixture manifest with content hashes. Keep application-state snapshots and credentials outside Git. Product-local numeric IDs belong in a retained preparation mapping, not in matched prompts.

For read-only trials, immutable analytics data can be shared. Check row/definition hashes before and after each batch; restore the known snapshot if they differ. Start every trial with a fresh workspace, native client session and MCP connection. Set the Lightdash user's fixture project before the batch; never let other work share that identity. Do not reset shared state while another trial is running. Query caches and metadata sync must be settled before measurement; either disable caching or record a consistent warm-cache policy. Run matched cells close together, alternate product order and record cloud outages/rate limits separately.

For any later write extension, the release inventories support saving content, but that is not enough to declare a reproducible scenario ready. Require a unique project/space or collection per trial, captured initial state, create/read-back verification and authoritative reset of questions/charts/dashboard layouts. Concurrency one alone does not prevent leftovers. Disable deliveries so writes cannot send email/Slack. Keep write results separate from these three read-only scenarios. Do not add dashboard filters, subscriptions or interaction tasks based on the historical tool catalog.

| Preparation work                                                   | Estimated hands-on effort                                         |
| ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Synthetic SQL, metadata contract, raw-data oracle and checks       | 2–4 hours                                                         |
| Local Metabase, sync, restricted identity and pinned-auth probe    | 1–3 hours                                                         |
| Lightdash Cloud, native YAML, metric validation and PAT probe      | 2–4 hours                                                         |
| Optional dbt route in place of direct SQL/native YAML              | Add 1–3 hours                                                     |
| Network, TLS/tunnel/free-Postgres access                           | 1–4 hours if a usable endpoint exists; otherwise external blocker |
| Runner configurations, independent verification and evidence smoke | 2–4 hours                                                         |

These are engineering estimates, not measured setup durations. Expect roughly **1–3 working days** once access is available. Enterprise licensing, account approval or corporate networking can add unbounded calendar delay. A saved-content extension adds reset work and is not included.

## Account, payment and expected costs

| Item                               | Minimum prerequisite                                                | Expected pilot cost / exposure                                                                                                                                                                                                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lightdash Cloud                    | Account/org, trial, project permissions, PAT                        | Advertised 21 days, no payment details. Confirm MCP entitlement. Cloud Pro afterward $3,000/month; avoid committing a paid plan for this pilot. [1](https://www.lightdash.com/pricing)                                                                                                                                                  |
| Lightdash self-hosted official MCP | Enterprise entitlement, key, HTTPS and deployment                   | Quote/trial entitlement unknown; not a free OSS path. [2](https://docs.lightdash.com/self-host/enterprise-features/mcp)                                                                                                                                                                                                                 |
| Metabase OSS                       | Local admin setup, restricted analyst/session or key                | $0 license; no vendor account/card. Local compute/storage still consumed. [3](https://www.metabase.com/articles/ai-answers-open-source-metabase)                                                                                                                                                                                        |
| Metabase Cloud alternative         | Email/account and card, instance admin                              | 14-day trial; cancel before conversion. Published monthly Starter $100 including five users; Pro $575 including ten. Neither is necessary for MCP. [32](https://www.metabase.com/learn/sql/getting-started/introduction) [33](https://www.metabase.com/pricing) [34](https://www.metabase.com/articles/start-free-open-source-or-cloud) |
| PostgreSQL + local dbt Core route  | Existing local capacity and later approved software setup           | No paid warehouse/dbt Cloud required; electricity/storage and preparation time                                                                                                                                                                                                                                                          |
| Free hosted PostgreSQL alternative | Approved additional account, available free allowance, TLS endpoint | Potential $0 infrastructure; free-tier entitlement, sleep/limits and egress remain unverified                                                                                                                                                                                                                                           |
| Bastion/TCP connectivity           | Existing reachable infrastructure or approved provisioning          | Potential $0 if already available; otherwise unknown hosting/network cost                                                                                                                                                                                                                                                               |
| Agent models                       | API credentials and supported small/fast model in current runner    | Unknown until model/rates and smoke usage are selected; a **$5–25 planning allowance** for 18 small-model trials plus bounded probes is an estimate, not a quote or spending authorization                                                                                                                                              |

Model charges depend on task plus debrief, discovery payloads, output length and retries. Use `input_tokens × input_rate + output_tokens × output_rate` with rates per matching token unit, including cache/tool/provider charges where applicable. Capture actual usage and costs from the pilot; missing cost is unknown, not zero. Current pinned runner's API-key contract cannot assume subscription billing from a newer local Intermesh build.

## Limitations and counterevidence register

| Tempting claim                                             | Evidence that limits it                                                                                             |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| “Metabase MCP requires Pro/Enterprise”                     | Current official product/pricing material includes MCP in OSS; paid governance is distinct                          |
| “Metabase OAuth blocks any current Intermesh comparison”   | Exactly v0.64.1 source retains static session/key compatibility; live smoke still required                          |
| “Historical Metabase success proves current compatibility” | Historical server release is not established; current tools/auth changed                                            |
| “Lightdash must have dbt”                                  | Dedicated current docs support native YAML; pricing FAQ is lagging                                                  |
| “Cloud trial means all prerequisites are free and ready”   | Entitlement, trial-clock detail, network path, free database access and model usage are unverified                  |
| “Lightdash is semantic and Metabase is just SQL”           | Both expose reusable metrics/semantic metadata and query capabilities                                               |
| “Correct tool calls prove the answer”                      | Native checks cover observed interface evidence; final numeric/narrative correctness needs independent verification |

No live MCP initialization/query, account login, network test, model call or database connection was attempted. Documentation establishes feasibility, not operational readiness. Current docs and moving source branches can lead released behavior; tagged source is stronger evidence for a pinned local deployment. Cloud upgrades can invalidate a recorded catalog during a campaign. No attempt was made to prove equal hosted latency or vendor-managed AI performance.

## Recommendations: exact blockers and minimal readiness check

**Prepare the three read-only scenarios first.** Prefer Lightdash Cloud trial plus local Metabase OSS v0.64.1. Choose shared local PostgreSQL only when a supported reachable path already exists; otherwise consider an approved free hosted PostgreSQL copy. The data volume is trivial; access and connectivity decide the topology.

Remaining blockers are concrete: Lightdash trial/org access and MCP entitlement; both restricted identities and credentials; a reachable identical data snapshot; actual Lightdash Cloud build/tool inventory; exact Metabase static-auth behavior; model access/balance; prepared container compatibility; independent answer evidence retention. Fully local Lightdash additionally needs Enterprise licensing. A Metabase deployment requiring refreshed OAuth additionally needs runner support or an explicitly scoped external authorization workflow.

The minimal later readiness gate is:

1. **Record identity and access.** Exact Metabase release/image digest; Lightdash deployed build or provider-confirmed identity; trial expiry; metric definitions; current tool/schema inventory; pinned client/Skill revisions. If Cloud build identity is unavailable, record that reproducibility limit explicitly.
2. **Verify fixture and permissions independently.** Fifteen raw rows, identical hashes, core order IDs, 2,600,000/2,800,000-cent totals, UTC dates and equivalent read access. Confirm denied content/data writes using permission inspection or a disposable permission probe outside measured trials.
3. **Validate future configurations with the repository runner.** Use `rtk pnpm exec inter --project-dir . eval setup <name> --check-only`, then approved preparation and `rtk pnpm exec inter --project-dir . --json --dry-run eval run <name>`. Neither command establishes live query readiness. No configurations were authored in this research.
4. **Probe the actual execution path, not a host curl alone.** In the prepared selected client/container, through the exact forwarder/header path: initialize, discover tools, read the intended metric, run one known aggregate and retrieve a known order with refund/discount fields. For Lightdash confirm the sole selected project; for Metabase verify scoped calls actually execute, not just list. Confirm large-catalog loading, result pagination/polling, unattended permissions and a bounded model response. Preserve sanitized evidence.
5. **Check evidence and stop conditions.** Retain task output, answer file, complete relevant MCP results and public-safe trace; verify the independent checker can read them. If entitlement/auth/query/identity/retention fails, mark that cell unready and stop before the measured batch. Do not score preparation failures as agent execution failures.

Only after those five checks pass is the comparison **ready to run**. No evidence currently supports that stronger status.

## Methodology appendix and local evidence

Read the target repository's AGENTS.md, local setup-interface-eval and managed Intermesh Skills, pinned schema/source references, installed package/runtime code, existing Metabase configuration, two saved result bundles and a public trace. The Intermesh checkout's newer Skills were read as context, then compared with the registry package to avoid importing unsupported authentication fields. Read-only version/path checks confirmed Node 22.23.2, pnpm 11.21.0, Intermesh 0.4.5 and host Harbor 0.22.0. No new image was built.

Official product research covered licensing/pricing, versioned server auth paths, current documentation, release pages, Skills, PostgreSQL/dbt and network setup. Parallel documentation review was reconciled against tagged code where current/master behavior conflicted. Source confidence is high for published entitlement rules and tagged code; medium for source-inferred operational compatibility; unknown for untested account entitlements, environment/network health and actual model costs. Vendor pages are authoritative about their own terms but remain vendor claims. Estimates and proposed expected answers are explicitly separated from observed results.

This single document contains the source register, contradictions and proposed verification protocol. No separate evidence/configuration/report files were created. Existing dirty files and historical evaluation artifacts were preserved.

Research verification: report structure/citation checks passed; all 34 bibliography URLs were accessible to the citation checker; arithmetic matched the proposed totals and contributions. The actual pinned Harbor Python also reports 0.22.0. Repository-wide `pnpm check` stopped at seven existing lint errors in `.local/api-costs/extract-mcp-calls.cjs`. `pnpm eval:validate` stopped at the existing `firecrawl-connection-readiness-2026-10-12` configuration, whose subscription `auth` field is unsupported by the pinned 0.4.5 schema and lacks `model_credential_env`. Neither unrelated problem was changed. These checks did not launch evaluations.

## Bibliography

All web sources were retrieved on 21 October 2026. Dates below identify retrieval year, not necessarily original publication. Versioned links are preferred where behavior is release-specific.

[1] Lightdash (2026). "Pricing & Plans". [Official pricing](https://www.lightdash.com/pricing).

[2] Lightdash (2026). "MCP: self-hosted Enterprise". [Official deployment documentation](https://docs.lightdash.com/self-host/enterprise-features/mcp).

[3] Metabase (2026). "Natural language questions in open-source Metabase". [Official article](https://www.metabase.com/articles/ai-answers-open-source-metabase).

[4] Lightdash (2026). "Lightdash YAML". [Official semantic-layer documentation](https://docs.lightdash.com/semantic-layer/yaml).

[5] Metabase (2026). "Metrics". [Official semantic-layer documentation](https://www.metabase.com/docs/latest/data-modeling/semantic-layer/metrics).

[6] Lightdash (2026). "Lightdash MCP server". [Official MCP documentation](https://docs.lightdash.com/agents/lightdash-mcp).

[7] Lightdash (2026). "Release 3.13.1". [Exact GitHub release](https://github.com/lightdash/lightdash/releases/tag/3.13.1).

[8] Lightdash (2026). "CLI package manifest, 3.13.1". [Tagged source](https://raw.githubusercontent.com/lightdash/lightdash/3.13.1/packages/cli/package.json).

[9] Metabase (2026). "Licenses and terms of service". [Official licensing](https://www.metabase.com/license/).

[10] Metabase (2026). "MCP validation, v0.64.1". [Tagged source](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/mcp/validation.clj).

[11] Metabase (2026). "Metabase 64.1". [Exact GitHub release](https://github.com/metabase/metabase/releases/tag/v0.64.1).

[12] Metabase (2026). "MCP server". [Official current documentation](https://www.metabase.com/docs/latest/ai/mcp).

[13] Metabase (2026). "Session middleware, v0.64.1". [Tagged source](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/server/middleware/session.clj).

[14] Metabase (2026). "MCP transport, v0.64.1". [Tagged source](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/mcp/transport.clj).

[15] Metabase (2026). "MCP scope matching, v0.64.1". [Tagged source](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/mcp/scope.clj).

[16] Metabase (2026). "MCP server README, master as observed". [Moving source; not the release contract](https://raw.githubusercontent.com/metabase/metabase/master/src/metabase/mcp/README.md).

[17] Metabase (2026). "OAuth settings, v0.64.1". [Tagged source](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/oauth_server/settings.clj).

[18] Metabase (2026). "OAuth API, v0.64.1". [Tagged source](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/oauth_server/api/oauth.clj).

[19] Lightdash (2026). "Agent skills". [Official Skills documentation](https://docs.lightdash.com/workflow/install-agent-skills).

[20] Metabase (2026). "Agent Skills". [Official repository](https://github.com/metabase/agent-skills).

[21] Metabase (2026). "MCP v2 API and instructions, v0.64.1". [Tagged source](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/src/metabase/mcp/v2/api.clj).

[22] Metabase (2026). "MCP server tools, v0.64.1". [Generated released tool documentation](https://raw.githubusercontent.com/metabase/metabase/v0.64.1/docs/ai/mcp-tools.md).

[23] Lightdash (2026). "Connect your warehouse and project". [Official database/onboarding documentation](https://docs.lightdash.com/integrations/connect-project).

[24] Metabase (2026). "PostgreSQL". [Official connection documentation](https://www.metabase.com/docs/latest/databases/connections/postgresql).

[25] dbt Labs (2026). "Connect Postgres to dbt". [Official adapter documentation](https://docs.getdbt.com/docs/local/connect-data-platform/postgres-setup).

[26] dbt Labs (2026). "Add Seeds to your DAG". [Official seed documentation](https://docs.getdbt.com/docs/build/seeds).

[27] Lightdash (2026). "Syncing dbt projects". [Official deployment documentation](https://docs.lightdash.com/integrations/dbt/projects).

[28] Lightdash (2026). "Connect through SSH tunnel". [Official documentation source](https://raw.githubusercontent.com/lightdash/mintlify-docs/main/integrations/connect-through-ssh-tunnel.mdx).

[29] Metabase (2026). "SSH tunneling". [Official network documentation](https://www.metabase.com/docs/latest/databases/ssh-tunnel).

[30] Docker (2026). "Explore networking how-tos on Docker Desktop". [Official networking documentation](https://docs.docker.com/desktop/features/networking/networking-how-tos/).

[31] PostgreSQL Global Development Group (2026). "Privileges". [Official PostgreSQL documentation](https://www.postgresql.org/docs/current/ddl-priv.html).

[32] Metabase (2026). "Introduction to SQL: getting started". [Official tutorial and trial requirements](https://www.metabase.com/learn/sql/getting-started/introduction).

[33] Metabase (2026). "Pricing". [Official plan pricing](https://www.metabase.com/pricing).

[34] Metabase (2026). "Start free: Open Source or Cloud". [Official trial explanation](https://www.metabase.com/articles/start-free-open-source-or-cloud).
