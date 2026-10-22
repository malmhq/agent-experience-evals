# Lightdash sales comparison — admin baseline

Prepared on 2026-10-21 in the dedicated **Agent Interface Evals** Cloud organization. [Open the project](https://app.lightdash.cloud/projects/ab926002-a6a3-4248-a079-d760923443b5/home). Actual server UI: **v3.21.4** on 2026-10-22 (v3.10.0 during initial preparation); project UUID `ab926002-a6a3-4248-a079-d760923443b5`. No payment details were entered. The advertised trial is 21 days; the exact account expiry/native-YAML clock trigger remains unverified. Do not allow a paid upgrade.

The owner authorized Neon Free after confirming there was no public SSH/tunnel route from the local machine. A separate Free organization **Agent Interface Evals** and project `analytics-sales-eval-20261021` (`late-paper-09900586`, AWS us-east-2, PostgreSQL 18) were created. An existing unrelated paid Neon organization was left unchanged. No payment details or paid upgrade were used. Lightdash Cloud cannot reach the local Docker loopback address; the hosted mirror removes that network blocker without exposing the local machine.

## Data and model

`../setup-neon.py` loads the same fixture SQL, omitting only creation of the unrelated Metabase application database. Owner connection details stay in `~/.intermesh/fixtures/analytics-sales-20261021/neon.json`, mode 600. The script uses the pinned PostgreSQL client image and a trusted host CA bundle from Python's default SSL paths. It requires full hostname/certificate verification and channel binding; it never disables TLS verification. Run only while the suite is idle:

```sh
rtk proxy python3 fixtures/analytics-sales/setup-neon.py
```

The 15-row mirror passes the independent SQL oracle and checksum `ec015edd420c3af5a1f9b86a81bbd692`. Lightdash uses `lightdash_reader`, restricted to SELECT on `analytics.fct_orders`, with UTC and TLS `verify-full`; the trusted public CA bundle was uploaded. Metabase retains its equivalent local snapshot. Compare correctness across these identical immutable fixtures; hosted-versus-local latency is a topology difference, not a controlled product-speed result. The Neon owner credential is never a trial input.

The native YAML model here deployed successfully using cached `@lightdash/cli@3.13.1` and Node 24.20.0; compilation produced one explore and zero errors. No dbt or paid warehouse was needed. Preparation CLI/server versions differ; deployment compatibility was exercised. Preparation env, build output and deploy log remain outside Git under the external fixture directory.

MCP is enabled at `https://app.lightdash.cloud/api/v1/mcp`; MCP content changes are disabled. Live SDK discovery found 32 tools and four native Skills, including `filter-expressions`. After reading that Skill, preparation queries retrieved Net revenue EUR, chronological April/May totals **€26,000 / €28,000**, and all eight order IDs/amounts; exact values matched the independent oracle. The initial requests used the owner's preparation PAT, which the owner later authorized for the matched admin baseline. Query execution may create transient query-history/share references; no saved chart/dashboard was authored. Private receipts: `lightdash-inventory.json`, `lightdash-discovery.json`, `lightdash-filter-skill.json`, `lightdash-query-evidence.json`, `neon-fixture-verification.txt`.

## Chosen permissions and execution

On 2026-10-22 the owner explicitly chose **admin accounts for both products, with read-only database access**. The Lightdash admin PAT is now privately configured as `LIGHTDASH_TOKEN`; it expires 2026-10-28. Earlier exposed token values were revoked. Service accounts remain unavailable in this trial, but they are no longer a blocker for this chosen baseline. Do not present this as a restricted business-viewer comparison.

Both products permit structured queries and native SQL. Their warehouse roles remain SELECT-only: raw tables, writes, schema creation, temporary tables and role administration are denied and independently checked by `../verify.sql` on both snapshots. Lightdash MCP content changes remain disabled; Metabase exposes content-write tools to its admin. The three tasks forbid writes and traces require inspection. These content-permission surfaces differ, and no saved-content tasks are included.

The authored [Lightdash evaluation](../../../.intermesh/evaluations/lightdash-2026-10-21T145541Z/eval.json) now has seven matched read-only scenarios. The completed comparison contains 42 trials per product, 84 total, using Codex/Luna and Claude Code/Haiku subscriptions. See [final findings](../../../docs/evaluations/lightdash-metabase-extension-results-2026-10-22.md) for native grades, independent checks and the phased scheduling baseline.

The selected private subscription runner successfully prepared Lightdash with the same image as Metabase: Codex 0.159.0 / Claude Code 2.1.306, image `sha256:f659336fc710ca94300a4c8be7d2c0149512de08d3dbe0dad17cd2840d1d16e3`. Dry run reports ready with all required references available. Actual execution and independent-answer verification are recorded in the evaluation README after the readiness runs finish. Account-wide remaining subscription quota is not established by a successful small request.
