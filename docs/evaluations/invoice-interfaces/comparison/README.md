# Invoice MCP comparison

One authored evaluation and one combined report per product: eight unchanged
read-only workflows, two agent/model pairs and one attempt per cell. That is
16 trials per product, 32 total. Earlier pilots and readiness probes are excluded.

| Product       | Evaluation                                                                                    | Report                                                                                  | Combined run data                                                                        |
| ------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Invoice Ninja | [eval.json](../../../../.intermesh/evaluations/invoice-ninja-2026-10-21T200000000Z/eval.json) | [HTML](../../../../reports/evaluations/invoice-ninja-2026-10-22T104249429Z/report.html) | [JSON](../../../../reports/evaluations/invoice-ninja-2026-10-22T104249429Z/results.json) |
| Zoho Invoice  | [eval.json](../../../../.intermesh/evaluations/zoho-invoice-2026-10-21T200000000Z/eval.json)  | [HTML](../../../../reports/evaluations/zoho-invoice-2026-10-22T105437684Z/report.html)  | [JSON](../../../../reports/evaluations/zoho-invoice-2026-10-22T105437684Z/results.json)  |

Each report is a derived run view of two saved executions. Every trial retains
its exact `source_run_id`, `source_trial_id`, native verdict and public trace
bytes. All 32 trials are graded with public traces; 15 traces retain their native
size limits. No task was rerun or regraded for consolidation.

| Product       | Claude Code / Haiku | Codex / Luna        | Native total         |
| ------------- | ------------------- | ------------------- | -------------------- |
| Invoice Ninja | 5 passed / 3 failed | 7 passed / 1 failed | 12 passed / 4 failed |
| Zoho Invoice  | 4 passed / 4 failed | 6 passed / 2 failed | 10 passed / 6 failed |

There are no execution errors, assessment errors, unassessable or ungraded
trials. These are native grades, not independently corrected success rates.
One attempt per workflow/model does not establish a stable product ranking.

## Execution basis

Both clients used subscription authentication, one repetition and concurrency
one. Suites ran serially. Models: `claude-haiku-4-5-20251001` and `gpt-6-luna`.
Client versions: Claude Code 2.1.284 and Codex 0.159.0. The [setup notes](../README.md)
record deployment pins and the authorized local runner exception.

| Product       | Claude source run                    | Codex source run                     |
| ------------- | ------------------------------------ | ------------------------------------ |
| Invoice Ninja | `eval-2026-10-22T084451454-5d935996` | `eval-2026-10-22T104249429-1e59ba1c` |
| Zoho Invoice  | `eval-2026-10-22T090053333-3c9afa8e` | `eval-2026-10-22T105437684-acb992e9` |

Original native exports are archived privately with verified hashes. Combined
JSON records source runtime images and per-trial mappings. Trace identities stay
unchanged even when the combined display uses a different agent index. No new
native execution was fabricated to represent the merge.

Registry 0.4.5 rejects subscription `auth`; `pnpm eval:validate` remains a merge
blocker. The compatible local runner accepted both contracts. Neither models
nor billing were changed to satisfy registry validation.

## Workflows and grading

| Scenario                    | Expected artifact                                                  | MCP call ceiling |
| --------------------------- | ------------------------------------------------------------------ | ---------------- |
| `collections-aging`         | All overdue balances by customer and three aging buckets           | 32               |
| `customer-identity`         | Correct similarly named customer, email and all open invoices      | 20               |
| `payment-reconciliation`    | Two payments, dates, references and outstanding amounts            | 16               |
| `invoice-discrepancy`       | Two line items, quantities, prices, discount and final total       | 14               |
| `customer-statement`        | Issued-invoice statement and reconciled customer summary           | 20               |
| `complete-invoice-register` | All 240 invoices once, including drafts and paid records           | 32               |
| `business-period`           | Inclusive invoice-date and due-date filters with positive balances | 28               |
| `missing-invoice`           | Exact not-found result and claimed customer's known invoices       | 14               |

The same ceilings were set before the runs for both products. They allow
discovery, relationship lookup and recovery, but are broad allowances rather
than calibrated efficient baselines. They are post-run grading checks, not
runtime stops; numeric ceilings were not included in task prompts. `5/32 calls`
means five observed calls against a maximum of 32. Do not tune thresholds against
observed scores.

Requirements check CSV hashes, relevant MCP evidence and call counts. Hashes can
reject valid optional quoting. Zoho's Claude complete register and Luna
customer-identity outputs match expected parsed records but fail the native hash
check. Their grades remain visible. Luna's Ninja register has correct data but
exceeds 32 calls (37); Luna's Zoho business-period output has correct data but
exceeds 28 calls (157).

Separate artifact correctness, retrieval completeness and interface effort.
Final prose, arithmetic explanations and honest disclosure require trace review;
file checks do not independently grade them. Agent debriefs are feedback, not
established interface defects. MCP counts omit client discovery and unrelated
shell work.

## Data and interface boundaries

`fixtures.py` extends seven records in `../fixtures.json` to six customers and
240 invoices. As-of date: 2026-10-21; EUR; tax: zero. It covers similar names,
partial/full payments, a 10% global discount, drafts, due-today/future dates,
aging buckets, pagination and a missing number. Tax policy, multiple currencies
and histories above 500 are excluded.

No fixture, oracle, seed script or private record manifest is mounted in a trial.
Only expected hashes appear in `eval.json`. Each task gets a fresh workspace and
reads the same frozen remote dataset. Host-only setup and verification commands
are in the [setup notes](../README.md).

Ninja's pinned community MCP exposes 20 tools, including seven unrelated write
tools that trials do not use. Search returns at most 50 hits from up to 500
fetched records; customer/date partitioning retrieved all 240 during verification.
Zoho exposes nine selected official read tools and returns invoice pages of
200 and 40. Missing selected tools are not vendor-wide capability gaps. Mutations,
sending, payment processing, documents, expenses and recurring billing are excluded.

Observed Claude failures include incomplete retrieval after truncation or a first
page, interpretation mistakes and an unexecuted discrepancy task on both
products. They must not all be attributed to MCP defects. Zoho's large
200-invoice response also triggered client output offloading. Runtime duration
includes agent work; it is not provider API latency. Ninja is local and Zoho hosted.

The final read-only fixture check passed for all 240 invoices and six customers
per product, discount details and payment references. This is not an audit of
every entity or possible side effect. Public traces retain native redaction and
clipping; raw evidence and credentials remain private. Reports have not been
published. No further trials are authorized by this consolidation.
