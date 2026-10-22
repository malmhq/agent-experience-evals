# Matched analytics sales fixture

This is the shared fixture for the Lightdash/Metabase comparison in [the feasibility report](../../docs/evaluations/lightdash-metabase-feasibility-2026-10-21.md). Authored evaluations: [Metabase](../../.intermesh/evaluations/metabase-2026-10-21T145541Z/eval.json) and [Lightdash](../../.intermesh/evaluations/lightdash-2026-10-21T145541Z/eval.json). [Lightdash preparation](lightdash/README.md) has a connected Cloud project and verified Neon Free mirror; the owner chose admin identities for both products on 2026-10-22. The original three workflows are preserved; the [four-workflow extension](#extended-comparison) adds coverage to the same saved runs.

Canonical checkout: `<evaluation-checkout>`, branch `codex/lightdash-metabase-eval`. The original checkout is preserved. Use this worktree for subsequent preparation; both paths refer to the same isolated Compose project and external state, so they must not execute overlapping batches.

Prepared local setup: PostgreSQL and Metabase OSS v0.64.1 (`7010f27`) run in Compose project `ax-analytics-sales-20261021`. Both images are pinned by digest. Metabase is at [localhost:13039](http://localhost:13039); PostgreSQL is bound only to `127.0.0.1:15439`. No local port was exposed publicly. The owner subsequently authorized a separate Neon Free project for an identical hosted mirror used by Lightdash Cloud; no paid resource or payment details were used. The local PostgreSQL port cannot be used directly by Lightdash Cloud.

## Prepare and verify

The private `.env` has generated `POSTGRES_PASSWORD`, `LIGHTDASH_DB_PASSWORD` and `METABASE_DB_PASSWORD`. It is ignored by Git and mode 600. On a new checkout, generate fresh values privately before starting; never commit/copy live passwords into the SQL or Compose file.

```sh
rtk docker compose --project-directory fixtures/analytics-sales up -d
rtk proxy python3 fixtures/analytics-sales/setup-metabase.py
rtk docker compose --project-directory fixtures/analytics-sales exec -T postgres psql -U postgres -d sales < fixtures/analytics-sales/verify.sql
rtk node ~/.intermesh/fixtures/analytics-sales-20261021/runner/dist/index.js --project-dir . eval setup metabase-2026-10-21T145541Z --check-only
rtk node ~/.intermesh/fixtures/analytics-sales-20261021/runner/dist/index.js --project-dir . --json eval setup metabase-2026-10-21T145541Z
rtk proxy python3 fixtures/analytics-sales/probe-metabase.py
```

`setup-metabase.py` targets only this local instance, creates/reuses its data connection, two first-class metrics, their collection and the admin evaluation session. The built-in Sample Database connection is removed only in this isolated fixture to avoid an unrelated second dataset. Admin credentials and resource mappings are stored under `~/.intermesh/fixtures/analytics-sales-20261021/metabase.json` (mode 600). It saves only the admin session in the eval-local private `.env`, preserving existing unrelated entries. The requested subscription setup separately reuses only the existing campaign's two subscription references; it copies no API keys or Codex token file. Setup does not start model calls or evaluation trials.

`probe-metabase.py` uses the suite's private subscription runner's forwarder and the MCP SDK image produced by Intermesh setup. It verifies metric retrieval, both monthly totals and every supporting row, then checks tool discovery with the prepared native Codex image. It makes no model requests and does not establish either model's subscription quota or live access. This probe currently targets this Mac's ARM64 runtime and observed container UID 1001; repeat/adapt preparation before using a different host/runtime. Private results are under the same external fixture directory. The exact local-runner exception and hashes are documented in the Metabase README; the repository CLI pin is unchanged.

## Business contract and oracle

The 15-row raw fixture has eight included EU/EUR paid non-test orders and seven traps. `analytics.fct_orders` preserves one order grain, UTC reporting dates, integer source cents and unfiltered net/gross amounts. Readers can SELECT the mart, not raw data or write tables. Net revenue EUR adds the paid/non-test/EUR restrictions in both product metrics; region remains a query filter. Refunds belong to the original UTC order month; amounts exclude tax/shipping; no FX conversion.

The owner SQL oracle reads raw amounts independently. April/May totals are 2,600,000/2,800,000 cents. Partner contributes +600,000 cents and selfserve −400,000; customer deltas C01/C02/C03/C04 are −100,000/−300,000/+400,000/+200,000. The initial raw checksum is `ec015edd420c3af5a1f9b86a81bbd692`. Preserve it before/after a batch.

The owner chose application-admin identities for both products, backed by SELECT-only warehouse roles. Native SQL is enabled on both products. This is an admin workflow comparison, not a least-privilege analyst comparison. Lightdash globally disables content changes via MCP; Metabase's admin can still use content-write tools. Tasks forbid writes, and actual traces need inspection. Database permissions independently enforce fixture immutability; no claim of identical content-write surfaces is made.

After an authorized trial, check its retained answer independently:

```sh
rtk proxy python3 fixtures/analytics-sales/verify-answer.py compare-revenue-periods /absolute/path/to/retained/outputs/answer.json
```

Use the actual scenario ID for the other scenarios. This checks answer values/structure, not truth of source references, metadata prose, UTC claims or causal narrative. Inspect trace responses separately. Never stage this fixture, oracle, private state or answer checker into the agent workspace.

## Isolation and reset

The local stack is separate from existing workloads. Share immutable data for read-only trials; use a fresh agent workspace/session each time. Lightdash uses the authorized admin identity with only one fixture project. Metabase exposes only the synthetic sales database after its bundled sample connection is removed. No saved-content mutation scenarios are included.

Stopping these services preserves the fixture:

```sh
rtk docker compose --project-directory fixtures/analytics-sales stop
```

A reset must be done only while this suite is idle. Remove only this Compose project's volume, remove its external private bootstrap state, generate new private credentials if needed, then rerun startup/bootstrap and Intermesh setup. Reset invalidates Metabase IDs/sessions. The hosted Neon mirror is a separate resource and is not reset by removing a local Docker volume; verify both checksums and reader credentials before resuming. Neon/Lightdash resources persist after stopping Compose. Delete only these named disposable cloud resources through their normal controls when cleanup is explicitly requested. Never delete other Docker containers, volumes or evaluation evidence as cleanup.

## Remaining access

Dedicated Codex and Claude subscription references are configured, with no API fallback. The local stack is running and both candidates are prepared with the same exact runtime image. Lightdash Cloud v3.21.4 is connected to the verified Neon mirror; Metabase stays local. The prior restricted-identity blocker was resolved by the owner's explicit choice of matching admin accounts. Bounded readiness trials verify actual native clients, forwarders and model access; see each evaluation README for retained run IDs and findings. Remaining account-wide quota and a future hosted Lightdash version are not guaranteed. The original 36 comparison trials completed: Metabase 16 passed, 1 failed, 1 unassessable; Lightdash 10 passed, 5 failed, 3 unassessable. Both had zero execution errors and zero ungraded trials. These are native grades, including agent self-assessments, not complete independent verification.

## Extended comparison

The owner authorized four additional matched read-only scenarios on 2026-10-22:

| Scenario                       | Coverage                                                                             | Independent expected outcome                                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reuse-filtered-dashboard`     | Read existing dashboard/tile, discover effective filters, reproduce query            | EU Partner Revenue Review → May partner net revenue; saved-tile paid/non-test/EUR/EU/partner and May UTC filters; 1,600,000 cents                                                  |
| `analyse-customer-segments`    | Discover/use many-to-one customer relationship, reconcile contribution, cite records | Enterprise 500,000→700,000; mid_market 1,400,000→1,700,000; small_business 700,000→400,000 cents. Small-business decline supported by A02/M02, customer C02                        |
| `audit-revenue-exclusions`     | Inspect included/excluded records and gross-to-net reconciliation                    | A01–A04/M01–M04 included; X01/X02 non-paid, X03 test, X04 non-EU, X05 non-EUR, X06/X07 outside period. Gross 6,100,000 − discounts 400,000 − refunds 300,000 = net 5,400,000 cents |
| `export-complete-order-ledger` | Complete retrieval across response limits, exact CSV without duplicates              | 640 qualifying May orders; 9,663,190 net cents; exact ordered rows match independently exported raw SQL oracle                                                                     |

The extension adds `fixture_raw.customers` (4 rows), `analytics.customers`, `analytics.customer_orders` (view over original orders), and a separate 647-row export ledger with seven exclusion/boundary traps. `extension.sql` is idempotent; it never truncates or changes original orders. `verify-extension.sql` checks privileges and computes independent raw-data checksums/answers. Both PostgreSQL snapshots have identical checksums: customers `e5d779d65af3b0a17f53ca2ea767abd9`, export `4856d0ab6aa08f5cc68d23f19f44da5b`. Original checksum remains unchanged. All product data access remains SELECT-only.

Lightdash gets three additional native models, including the customer join and governed metrics. Metabase gets matching views, PK/FK metadata and first-class Customer/Export Net revenue EUR metrics. `setup-extension-content.py` seeds the same saved dashboard and filtered tile via preparation REST APIs. Lightdash MCP content writes remain disabled. Saved chart values and live MCP queries were verified on both products; Lightdash's semantic join and Metabase's SQL join return identical segment totals. Both MCPs returned all 640 export records and the same total. The verification scripts and raw oracle stay outside trial inputs.

New prompts explicitly identify the intended synthetic workspace. This avoids the original Lightdash active-project ambiguity and is a documented phase difference, not a rerun or correction of earlier trials. Semantic and SQL routes are both accepted; these tasks compare equivalent business outcomes, not identical tool sequences. Saved-content creation/editing, scheduling, sharing and restricted-role enforcement remain outside coverage.

The original runs are `eval-2026-10-22T094110290-858e9070` (Metabase) and `eval-2026-10-22T100429021-0dac00d8` (Lightdash). Full original run folders, configs and file hashes were backed up outside Git before append. No original scenario, rubric, trial ID or grade is replaced. Native reports will include both phases; preserve the original snapshots for phase-specific comparisons.

The 16-trial pilot append started at 2026-10-22 12:17 UTC, Metabase first and Lightdash next. A five-minute heartbeat reviews the pilot before launching the remaining authorized repetitions. At 12:32 UTC the owner authorized product-level parallelism: Lightdash started alongside the healthy Metabase run without restarting trials. Each product retains concurrency one (at most two product trials); the existing cross-process Codex login lock serializes Codex subscription sessions. This changes the extension scheduling baseline; elapsed times can include shared-login waiting and should not be attributed solely to the product interface. Run one repetition per new workflow/client/product first (16 appended trials), inspect pilot evidence and independent checks, then append two more repetitions (32). Final intended scope: 84 trials overall, 42 per product, seven scenarios with three repetitions each. Preserve Codex 0.159.0/Luna and Claude Code 2.1.306/Haiku, subscription-only auth, the exact private runner/image, and one trial per product with the parallel scheduling described above. Supply only the selected eval-local credential references in the invoking process for saved-run commands; saved-run append does not automatically load the authored config's `.env`.

Use `verify-extension-answer.py <scenario-id> <retained-outputs-directory>` after execution. This checks exact values and complete CSV rows; references, join interpretation, filter provenance, narrative and actual read-only behavior still require trace inspection. Native self-review grades remain distinct from these independent checks. Agent failures remain evidence and are not retried merely to improve scores.

No additional paid infrastructure or model API keys are used. Existing free Neon/Lightdash trial limits and subscription quota apply. All new tasks read shared immutable fixtures in fresh trial workspaces; no per-trial database reset is needed. Stop the services only after the extension is terminal. Keep the new models/views/content available until all additions finish; do not delete historical evidence or unrelated resources.

## Completion

All 84 trials completed on 2026-10-22. Original36 evidence and grades are preserved. See [extended results and independent findings](../../docs/evaluations/lightdash-metabase-extension-results-2026-10-22.md) for native phase counts, the three cents-conversion errors missed by native grades, all12 exact exports, and the resolved report-schema validation issue. Reports were saved locally without publishing or changing native evidence.
