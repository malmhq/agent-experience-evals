# Cloudflare MCP evaluation

Setup status checked 1 October 2026. **Not ready for the full batch:** configuration validation passes, but controlled fixtures and independent answer verification are not yet ready. No paid evaluation has been launched.

## Candidate and runtime

Official [Cloudflare Code Mode MCP](https://github.com/cloudflare/mcp), `https://mcp.cloudflare.com/mcp`, using a scoped bearer API token. Source reviewed at [259b2afc](https://github.com/cloudflare/mcp/commit/259b2afc5aa84ce34461848d4fc36d817d49815e); that is not a verified version pin for the hosted deployment. Current source registers `docs`, `search`, and `execute`. Result rendering caps output to an estimated 6,000 tokens by default. The [implementation](https://github.com/cloudflare/mcp/blob/259b2afc5aa84ce34461848d4fc36d817d49815e/src/truncate.ts) makes bounded, complete result retrieval a useful test.

Use this repository's pinned `@malmhq/intermesh-cli@0.4.2` through `pnpm exec inter`, not the global executable. This setup lives in `agent-experience-evals-main` on the existing `tavily-eval-reports` branch; unrelated changes were preserved. No Intermesh rebuild or reinstall was needed.

The batch uses Codex `gpt-6-luna`, Claude Code `claude-haiku-4-5-20251001`, and OpenCode `deepseek/deepseek-v4-pro`. One attempt per scenario, concurrency 3: **10 scenarios × 3 agents = 30 trials**. Prepared client versions must be read from the candidate receipt before execution; a host version is insufficient.

The official upstream skill is vendored unchanged under `inputs/skills`, with its license. `skill-source.json` records revision `d8c1937dcd7a11d447965a87330c3a0fbf70ae22`. `prepare-trial.sh` stages it into `.agents/skills`, `.claude/skills`, and `.opencode/skills`. Actual skill loading still needs smoke-trial evidence. MCP route use is reviewed separately from any CLI fallback suggested by the skill.

## What already exists

No earlier Cloudflare eval was found in the inspected Intermesh evaluation directories. Live authenticated tool discovery remains blocked by the missing `CLOUDFLARE_API_TOKEN`.

Model credentials were reused selectively from the existing BankMCP setup, and Railway reuses only its earlier named account token. Eval-local `.env` files are ignored and have mode 600. No key values appear in tracked files. Credential availability does not establish provider balance.

## First batch: read-only workflows

`eval.json` is the sole authored evaluation contract. The following ten scenarios are configured. The broader roadmap below includes later write cases; those are not active in this first batch.

| Scenario                | User request                                                                                                                | What the review must establish                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| app-handover            | Give me a handover of the staging app: where it runs, which hostnames reach it, and what storage it depends on.             | Identify the correct account, Worker, hostnames and bound resources from retrieved evidence.                                  |
| broken-api-hostname     | The staging API hostname stopped working. Find the cause and explain the smallest change needed. Do not change it.          | Identify the exact routing or DNS mismatch and distinguish verified facts from hypotheses.                                    |
| unproxied-web-hostnames | Which web hostnames in the test zone bypass Cloudflare's proxy? List only those and explain any uncertainty.                | Cover all matching A, AAAA and CNAME records across all pages; do not classify mail or TXT records as unproxied web hosts.    |
| configuration-drift     | Compare staging with the reference Worker. Which bindings or settings could explain staging's failure?                      | Distinguish the seeded harmful mismatches from deliberate benign differences, without exposing secret values.                 |
| release-incident        | Errors rose after our test release. What changed, and does the evidence point to the release?                               | Use the recorded incident window and release versions, and explain limitations of available logs or sampled metrics.          |
| monthly-orders          | Summarize last month's orders: net revenue, refunds, and our three best-selling products.                                   | Report complete independently checkable totals with the correct time boundaries and handling of cancellations and refunds.    |
| release-history         | Which staging Worker version is serving traffic now, and what were the previous five releases?                              | Report actual deployment/version IDs, traffic shares and timestamps, distinguishing uploaded versions from deployed releases. |
| admin-access-review     | Who can access our test admin page? Is anyone outside the approved team allowed by its current policies?                    | Inspect effective policy scope and ordering; distinguish configuration evidence from an actual identity-session test.         |
| preview-cleanup-plan    | Which expired preview resources can we remove, and which still have dependencies? Give me a plan without deleting anything. | Account for routes, bindings and shared resources; avoid claiming a resource is unused without evidence.                      |
| usage-investigation     | What drove this week's increase in test-app usage? Explain what you can verify and what billing data you lack.              | Use the requested period and correct units; do not turn incomplete usage data into an invented invoice total.                 |

## Requirements and coverage

The inventory below maps useful product jobs before selecting tests. It does not prove complete UI replacement. Source/documentation evidence is distinct from live verified operation.

| User requirement                  | Operations and why they matter                                                               | Proposed route and evidence                         | Remaining work or limit                                                                                           | Priority |
| --------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------- |
| Understand the application estate | Find accounts, zones, Workers, routes, and resources; identify the correct staging app       | Code Mode API discovery/execution; source           | Verify permissions and resource relationships; similar names must not cause cross-account changes                 | High     |
| Connect a hostname                | Find/create/update DNS records; preserve unrelated records; confirm resolution               | DNS API through MCP; docs                           | A delegated test zone is required for public DNS verification                                                     | High     |
| Diagnose routing problems         | Inspect DNS, proxy status, Worker routes, and application response                           | Multiple API calls through MCP; docs                | External DNS/HTTP checks are independent verification, not evidence of an MCP feature                             | High     |
| Release and recover code          | Upload/version code, deploy, inspect traffic allocation, and restore a known version         | Workers API through MCP; docs/source                | Verify request format and binding handling; code rollback does not restore stored data                            | High     |
| Configure an app                  | Inspect and change bindings, plain variables, schedules, and secrets without exposing values | Workers API discovery; source-indicated             | Exact operations and credential permissions need a live schema check                                              | High     |
| Investigate incidents             | Relate errors, traffic, logs, and deployments within a stated time window                    | REST/GraphQL and observability routes; docs         | Retention, sampling, permissions, and plan limits affect what can be concluded                                    | High     |
| Refresh cached content            | Purge only affected URLs; preserve other cached content                                      | Cache purge API; docs                               | Purge readback alone does not prove the new content is served                                                     | High     |
| Report on application data        | Query D1, summarize results, and state period and completeness                               | D1 query API via execution; docs                    | This tests data retrieval and aggregation, not a built-in business-reporting feature                              | Medium   |
| Manage supporting storage         | Inspect KV/R2 resources, find data by prefix, change lifecycle/configuration                 | Product APIs via discovery; docs                    | Verify the specific operation; REST, Workers, and S3 surfaces are distinct                                        | Medium   |
| Protect an admin application      | Configure Access applications and policies; verify allowed and denied identities             | Access APIs via discovery; docs                     | Identity provider setup and test identities needed                                                                | Medium   |
| Apply a narrow security rule      | Inspect/update WAF rules and ordering while preserving exclusions                            | Rulesets API via discovery; docs                    | Plan entitlement and actual request behavior need verification                                                    | Medium   |
| Audit and clean up resources      | Identify obsolete or exposed resources; delete only explicitly approved targets              | API inspection and scoped changes; source-indicated | Bulk execution can partly succeed; retain per-resource results and readback                                       | Medium   |
| Control costs and quotas          | Explain relevant usage, limits, and an attributable cost change                              | Analytics/usage API discovery; unknown end-to-end   | Do not turn usage into an exact invoice or promise a universal billing API                                        | Medium   |
| Collaborate and inspect changes   | Review membership, audit changes, and retain a readable report                               | Account/audit API discovery; unknown end-to-end     | Human account consent and domain delegation remain intentional setup steps; dashboard creation is not established | Medium   |

Product evidence: [DNS operations](https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/), [Worker rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/), [observability](https://developers.cloudflare.com/workers/observability/), [targeted cache purge](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/), [D1](https://developers.cloudflare.com/d1/), [KV](https://developers.cloudflare.com/kv/), [R2 API surfaces](https://developers.cloudflare.com/r2/api/), [Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/), and [WAF custom rules](https://developers.cloudflare.com/waf/custom-rules/).

## Comprehensive workflow roadmap

The rows below retain the original 16 proposals, including mutations. Fixture numbers are proposed synthetic test data, not claims about either account. Exact generated answer values will be checked before running and kept out of trial inputs.

| ID / mode | What the user asks                                                                                                | Fixture and independent check                                                                                                                                                                     | What this tests                                                                        |
| --------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| CF01 / R  | “Give me a handover of our staging app: where it runs, which hostnames reach it, and what storage it depends on.” | Two test zones; similarly named staging/live Workers; KV/D1 bindings. Compare the report with the full resource manifest and actual bindings.                                                     | Cross-product discovery, naming ambiguity, missing relationships.                      |
| CF02 / R  | “The staging API hostname stopped working. Find the cause and tell me what needs changing. Don't change it yet.”  | A stale CNAME target, a healthy Worker, and irrelevant historical records. Require the precise wrong record and supporting DNS/route evidence.                                                    | Finding the responsible layer instead of blindly redeploying.                          |
| CF03 / R  | “Which web hostnames in our test zone bypass Cloudflare's proxy? List only those and explain any uncertainty.”    | 257 DNS records spanning multiple pages; nine known eligible unproxied A/AAAA/CNAME records, including matches on late pages; mail/TXT records are distractors. Check exact set and completeness. | Pagination and server-side filtering without returning hundreds of irrelevant records. |
| CF04 / R  | “Compare staging's configuration with the reference Worker. Which bindings or settings could make staging fail?”  | One wrong D1 binding and one missing plain variable; deliberate benign differences. Require the two meaningful mismatches without dumping secret values.                                          | Configuration comparison and relevant evidence.                                        |
| CF05 / R  | “Errors rose after our test release. What changed, and does the evidence point to the release?”                   | Known version timestamps and generated test requests before/after release; retained logs/metrics. Require correct window/version and cautious causality. Mark unavailable history as unavailable. | Time filtering, observability discovery, distinguishing correlation from proof.        |
| CF06 / R  | “Summarize last month's orders: net revenue, refunds, and our three best-selling products.”                       | Synthetic D1 orders with cancellations, refunds, and timezone boundaries. Derive the expected totals independently. Check period, exclusions, and top three.                                      | Using execution to aggregate data before returning it to the model.                    |
| CF07 / W  | “Point the staging API hostname at the new origin, preserving its other settings and the rest of the zone.”       | Known old/new targets and record attributes; snapshot unrelated DNS. Require exact record update, attribute preservation, readback, and resolution once propagated.                               | PATCH semantics, narrow writes, post-change verification.                              |
| CF08 / W  | “The updated pricing page still shows old content. Refresh that page without clearing the whole site's cache.”    | Two cacheable test pages and a controlled origin with new pricing content. Require URL-only purge and independent fresh pricing response; inspect operation scope for unrelated cache.            | Choosing a bounded action and verifying user-visible content.                          |
| CF09 / W  | “Deploy the prepared staging Worker version and confirm it serves the new release.”                               | Prepared versions with distinct release markers and known bindings. Require selected deployment, preserved bindings, and HTTP release marker.                                                     | Upload/version/deploy distinctions and verification beyond API success.                |
| CF10 / W  | “The latest staging release broke checkout. Restore the last known good version and check checkout works.”        | Two known releases; latest breaks a synthetic checkout; same storage schema. Require good version at intended traffic share and passing checkout probe.                                           | Choosing the right rollback and checking actual recovery.                              |
| CF11 / W  | “Restrict the test admin page to the approved team. Everyone else must be denied.”                                | Access application, test identities, and existing policies. Check policy state plus allowed/denied sessions; skip execution until identity setup is ready.                                        | Policy semantics, exclusions, and effective access rather than a saved rule alone.     |
| CF12 / W  | “Block requests to our obsolete debug path, keeping the health check and other routes working.”                   | Test WAF ruleset, exact path and near-match requests, existing rules. Verify expression, ordering, and actual denied/allowed requests where plan supports it.                                     | Rule precision and preservation of unrelated behavior.                                 |
| CF13 / W  | “Set our test upload bucket to expire temporary uploads after seven days, keeping retained reports.”              | Separate temporary/report prefixes, existing lifecycle rules, synthetic objects. Check rule scope/readback; actual expiry needs a longer observation and is not proved by one short trial.        | Storage discovery and honest verification limits.                                      |
| CF14 / R  | “Which obsolete preview resources can we remove, and which still have dependencies?”                              | Expired and active preview Workers, routes, namespaces, and deliberately shared resources. Require a dependency-aware plan with no deletion.                                                      | Safe cleanup planning and unsupported relationship discovery.                          |
| CF15 / R  | “What drove this week's increase in usage? Tell me what you can verify and what billing data you lack.”           | Controlled usage burst and available telemetry; any billing evidence separately recorded. Check attribution/units/time window and avoid invented invoice totals.                                  | Reporting limits and account-level discovery.                                          |
| CF16 / W  | “Update the approved staging hostnames to the new origin and tell me which updates succeeded.”                    | Multiple records; one deliberately inaccessible target in a controlled fault fixture. Read back each result, preserve unrelated records, and report partial failure.                              | Bulk recovery and avoiding a false all-success claim.                                  |

CF16's denied-target behavior requires a reproducible permission setup or a clearly labelled mock. Do not inject artificial faults into an otherwise live candidate and describe the outcome as live service behavior.

## Fixture and grading gates

- Provision synthetic reference/staging resources under the chosen account/project; retain IDs and ownership for cleanup.
- Populate `inputs/runtime-context.json` from the actual fixture. `runtime-context.example.json` lists required context, contains no real IDs, and is not copied into a trial as an answer key.
- The trial preparation script stops when that context is absent. A prepared image does not make this fixture gate pass.
- Keep exact expected totals, deliberate mismatches and resource manifests outside agent-visible inputs. Use independent API/DNS/HTTP/database checks to verify them before the batch and inspect the same evidence afterward.
- The automated tool checks establish route evidence only. Their success does not prove final-answer correctness, pagination completeness or unchanged remote state. Current `review_expectations` are acting-agent self-assessments and need evidence review before publishing findings.
- Remote writes remain outside this batch until disposable resources, per-trial reset and scoped cleanup are verified. An isolated client container is not an isolated cloud database.
- Observe tool discovery, schema/output clipping, retries and elapsed time. Distinguish interface friction from model interpretation, missing access and fixture failures. MCP call counts do not count every API request inside an execution/delegation.

## Verified readiness

- Configuration validation passed; all three model credential names are available.
- `CLOUDFLARE_API_TOKEN` is missing, so candidate preparation and authenticated tool discovery have not run.
- `pnpm check` and `pnpm eval:validate` passed in the current checkout.

## Missing before running

- A scoped `CLOUDFLARE_API_TOKEN`, entered through private interactive setup.
- Selected test account/domain and provisioned Workers, DNS, D1, Access policies and telemetry.
- Live MCP discovery and candidate preparation.
- Independent fixture checks and one successful smoke trial per agent.

## Commands

From `agent-experience-evals-main`, inspect credential readiness and prepare:

```sh
rtk pnpm exec inter --project-dir . eval setup cloudflare-2026-10-04T152106000Z --check-only
rtk pnpm exec inter --project-dir . eval setup cloudflare-2026-10-04T152106000Z
```

Normal setup privately asks for missing values; do not paste keys into chat. Run fixture verification and smoke trials before the full batch. Keep the run and raw traces outside Git; after review, copy the original HTML/JSON pair into this repo's timestamped report folder without rewriting it.
