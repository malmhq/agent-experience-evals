# Lightdash versus Metabase: extended results

All **84 authorized trials** completed: 42 per product, seven workflows, two clients and three repetitions. Both final native reports are available. Original trial/assessment bytes, grades, IDs and scenario definitions are unchanged. Original public trace payloads differ only in regenerated `generated_at`; complete original snapshots remain backed up privately.

- [Metabase native report](../../reports/evaluations/metabase-2026-10-22T094110290Z/report.html)
- [Lightdash native report](../../reports/evaluations/lightdash-2026-10-22T100429021Z/report.html)
- [Fixture, scenarios and preparation](../../fixtures/analytics-sales/README.md)

These repository bundles contain byte-identical native HTML, JSON and 42 traces each. Private execution logs were excluded. The reports are proposed through this PR; no hosted deployment or evaluation rerun was performed.

## Native grades

These include configured interface checks and agent self-assessments; they are not independent factual verification.

| Product   | Phase       | Passed | Failed | Unassessable | Execution errors | Not graded |
| --------- | ----------- | -----: | -----: | -----------: | ---------------: | ---------: |
| Metabase  | Original 18 |     16 |      1 |            1 |                0 |          0 |
| Metabase  | Appended 24 |     22 |      0 |            2 |                0 |          0 |
| Metabase  | Overall 42  |     38 |      1 |            3 |                0 |          0 |
| Lightdash | Original 18 |     10 |      5 |            3 |                0 |          0 |
| Lightdash | Appended 24 |     23 |      0 |            1 |                0 |          0 |
| Lightdash | Overall 42  |     33 |      5 |            4 |                0 |          0 |

The four additions test saved-dashboard reuse, customer-segment analysis, included/excluded revenue reconciliation and complete order export. A 16-trial pilot was reviewed before the remaining 32 additions. The original three test metric discovery, period comparison and explaining a revenue change.

## Independent review of all 48 additions

Every appended answer was checked against the separate SQL fixture oracle. Every CSV was compared with all expected rows, amounts, ordering and duplicates. Retained product calls/query evidence were inspected separately from self-reviews.

| Product   | Strict checker passes | Further business-value matches after schema-only diagnostic projection | Business-value errors |
| --------- | --------------------: | ---------------------------------------------------------------------: | --------------------: |
| Metabase  |               17 / 24 |                                                                      7 |                     0 |
| Lightdash |               12 / 24 |                                                                      9 |                     3 |

The diagnostic projection is not an official grade change. The prompt lists `status` without defining its field semantics; some agents used `ok`, `complete` or `reconciled` instead of the checker's expected `paid`. Some period objects have extra labels, which the prompt did not forbid but the exact-object checker rejects. Those strict mismatches remain recorded. For a separate business-value diagnostic only, the evaluator ignored extra period labels and interpreted status using independently supported inclusion rules. Native grades, retained answers, saved scenarios and the checker remain unchanged. These schema ambiguities alone should not be counted as product capability failures.

All **12 export trials** match the complete **640-row** fixture and **9,663,190 net cents**. Segment values and revenue reconciliations match after separating the schema ambiguities. The largest decline is small_business, 700,000→400,000 cents, supported by C02 orders A02/M02. Included revenue reconciles as 6,100,000 gross − 400,000 discounts − 300,000 refunds = 5,400,000 net cents.

### Three cents errors missed by native grades

All three Lightdash/Codex dashboard answers report `revenue_cents: 16000`. The retained query returns **16,000 EUR**, which should be **1,600,000 cents**. Each received a native passing grade. The product returned the expected revenue; the final answer failed to convert major currency units into cents. The native checks/self-reviews missed this error.

- [Repetition 1 trace](../../reports/evaluations/lightdash-2026-10-22T100429021Z/traces/scenario-3-coding-agent-0-repeat-1.json)
- [Repetition 2 trace](../../reports/evaluations/lightdash-2026-10-22T100429021Z/traces/scenario-3-coding-agent-0-repeat-2.json)
- [Repetition 3 trace](../../reports/evaluations/lightdash-2026-10-22T100429021Z/traces/scenario-3-coding-agent-0-repeat-3.json)

No saved-content mutation tools or unrelated MCP invocations were observed in the appended traces. Warehouse reader roles separately enforce SELECT-only access. This describes observed operations, not a complete audit of admin capabilities.

## Reproducibility and limits

Both runs retain image `sha256:f659336fc710ca94300a4c8be7d2c0149512de08d3dbe0dad17cd2840d1d16e3`. All 84 trials record subscription authentication: Codex 0.159.0 with `gpt-6-luna`, or Claude Code 2.1.306 with `claude-haiku-5-5`. No API fallback was used. Subscription cost fields are unknown, not measured zero. The exact private runner exception remains documented in preparation notes; the registry pin is unchanged.

Run IDs remain Metabase `eval-2026-10-22T094110290-858e9070` and Lightdash `eval-2026-10-22T100429021-0dac00d8`. Both providers used equivalent synthetic data, metric definitions, EUR amounts, UTC dates, admin application identities and SELECT-only database access. No real customer data or paid warehouse infrastructure was introduced.

The extension names the intended workspace and adds discoverable models and saved content. Original trials were preserved rather than rerun in that enriched context. Product-level parallel execution was authorized during the extension; each product retained concurrency one, and the existing shared Codex login lock serialized Codex sessions. Run wall-clock times include phase gaps, scheduling and possible login waiting; they do not isolate interface latency.

Semantic-model, native-query and client-side record-combination routes are accepted when they satisfy the same business task. These results do not establish restricted analyst-role parity, saved-content write parity, production-scale performance or causal product superiority. All original 36 grades were verified unchanged; their answers were not fully independently reverified in this extension review.

Some public traces truncate large discovery/query outputs. Retained private agent/query evidence supplements them. Exact artifact/oracle checks do not by themselves prove every source reference or narrative claim. Unassessable grades remain visible rather than being replaced with independent passes.

Detailed strict/diagnostic records, pilot review and original backups remain under `~/.intermesh/fixtures/analytics-sales-20261021/extension-20261022/`. Accounts, fixtures and services remain available; no teardown was performed.

## Report validation at PR preparation

The earlier evaluation checkout rejected result schema `0.2.0` with trace schema `0.1.0` when per-trial trace references omitted `schema_version`. Current main already treats native results and traces as independently versioned schemas. The PR uses that existing fix; no report, trace or validator was edited to bypass it. All evaluation/run/trial/scenario IDs and native bytes were verified. The current repository pin is Intermesh 0.4.6, which also validates the subscription configurations. This does not change the historical runner provenance above.
