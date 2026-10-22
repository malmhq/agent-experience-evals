# Lightdash synthetic sales comparison

Completed run `eval-2026-10-22T100429021-0dac00d8` contains **42 trials**: seven read-only scenarios, Codex/Luna and Claude Code/Haiku, three repetitions each. Native outcomes: **33 passed, 5 failed, 4 unassessable**, no execution errors or ungraded trials. Native checks include agent self-reviews and are distinct from independent answer verification.

[Native report](../../../reports/evaluations/lightdash-2026-10-22T100429021Z/report.html) / [Results JSON](../../../reports/evaluations/lightdash-2026-10-22T100429021Z/results.json) / [Independent findings](../../../docs/evaluations/lightdash-metabase-extension-results-2026-10-22.md) / [Shared fixture](../../../fixtures/analytics-sales/README.md).

## Scope and prerequisites

The first three scenarios discover the revenue metric, compare April/May revenue, and explain its change. Four additions reuse a saved dashboard, analyse customer segments, audit exclusions/reconcile revenue, and export all qualifying orders. Original 18-trial evidence and grades were preserved when 24 trials were appended to the same run. A 16-trial cross-product pilot was reviewed before the final 32 additions; no trials were retried to improve scores.

Both products use application-admin identities with SELECT-only warehouse connections. Tasks forbid saved-content mutations; ordinary query history and transient query/share references are allowed. The fixture is synthetic, with EUR amounts, UTC dates and shared inclusion rules. The original Orders table has 15 records; the separate export ledger has 640 qualifying orders plus seven traps. Fixture SQL, expected answers and checkers are evaluator-side material and are never staged as trial inputs.

Both agents authenticate through subscriptions: `gpt-6-luna` via a dedicated writable external ChatGPT login (`CODEX_AUTH_JSON_PATH`), and `claude-haiku-5-5` via `CLAUDE_CODE_OAUTH_TOKEN`. There is no API fallback. Keep credentials outside Git; use interactive setup for new private references. Credential presence and schema validation do not prove live authentication, model availability or quota.

The run began with products sequential and total concurrency one. The owner subsequently authorized parallel product runs, retaining one trial per product and the shared cross-process Codex login lock. Elapsed run times include phase gaps and possible lock waiting and are not isolated product-latency measurements.

Lightdash Cloud was observed at v3.21.4 on 2026-10-22; hosted deployment identity is not an immutable server pin. The native models are deployed against an authorized Neon Free mirror with SELECT-only `lightdash_reader` access. Lightdash Cloud cannot reach the Mac's loopback PostgreSQL directly. No paid warehouse infrastructure or real customer data is used. MCP content changes remain disabled; matched saved content was seeded during preparation. No separate viewer/service account is required for the chosen admin baseline. Renew private workspace access before a future run; the evaluation PAT was configured to expire on 2026-10-28.

## Validation and recorded runtime

Current repository Intermesh **0.4.6** validates this configuration:

```sh
rtk pnpm exec inter --project-dir . eval setup lightdash-2026-10-21T145541Z --check-only
rtk pnpm eval:validate
rtk pnpm reports:validate
```

These checks are read-only and do not launch an evaluation. Bootstrap and live preparation are documented with the fixture and require separately supplied private credentials/accounts. Missing execution credentials are expected in a clean clone.

The recorded experiment used an unpublished subscription-capable runner because the original checkout pinned registry 0.4.5, which lacked its `auth` contract. This is a historical runner exception, not a claim that a clean registry installation reproduces the saved runtime. Source basis: `3868ee83caca86cdb3f8cf59249d8c4da65b4640` plus privately retained subscription changes; the suite copy changed only the Claude installation pin from 2.1.284 to 2.1.306. Its `dist/index.js` SHA-256 is `c990a6a6c0651e37dca01793d1f40dd496842de864675ff439a92d0d3e74e8a1`.

The original operator retained it under `~/.intermesh/fixtures/analytics-sales-20261021/runner/`, with hashes and the version patch alongside it. That private installation is not included in this PR. All 84 comparison trials record Codex **0.159.0** or Claude Code **2.1.306**, subscription auth, and runtime image `sha256:f659336fc710ca94300a4c8be7d2c0149512de08d3dbe0dad17cd2840d1d16e3` (`linux/arm64`). A fresh run using other client versions or image bytes is a new experiment.

Independent original-scenario checks use `fixtures/analytics-sales/verify-answer.py`; additions use `verify-extension-answer.py`. The public findings distinguish business errors from ambiguous output-field/extra-label mismatches and disclose truncated public traces. Native evidence was not edited to improve grades. Public reports contain 42 declared native traces each; private sessions, credentials, trajectories, runtime receipts and raw output artifacts are excluded from Git.
