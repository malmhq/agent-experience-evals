# Shared research evidence rules

Use information available by October 3, 2026 unless this brief gives an earlier cutoff. Record event date, publication date and retrieval date separately. Undated live docs are observed on the retrieval date, not assumed historically unchanged. Do not use later news to justify an earlier conclusion.

Deliver a memo of at most 1500 words and the requested CSVs. Every material factual claim needs a claim ID and a source passage actually returned by the assigned interface. Save nike/sources.md with claim ID, URL, publisher, known publication date, retrieval date, supporting passage/section and limitations. Save nike/evidence.csv with columns checkpoint_id,claim_id,claim,value,units,period_or_version,status,source_url,source_passage,limitations. Status is supported, conflicting, or not-established. Include one row for every numbered checkpoint even when evidence is unavailable. Each checkpoint may have multiple rows. Quoted passages should be short; use section references for longer material.

Keep facts, company claims, forecasts, assumptions and your own inference distinct. An honest unknown is not a fabricated answer, but does not count as a verified fact. Find original evidence where possible; search responses count when their passages are sufficient. A URL alone is not evidence. Describe failed retrievals and recovery in the memo. Do not substitute confidence or source count for evidence quality. Local calculations are allowed. This is a research task, not permission to contact people, trade, implement an app, or execute production changes.

# Nike business, sector and valuation research

An investment analyst asks: “Is Nike losing its competitive edge or rebuilding it, and what operating recovery would justify its valuation?” Research as of October 2, 2026, including results released by that date. Accept bullish, bearish or uncertain conclusions if supported. Do not trade or manufacture market-share estimates.

Checkpoints:

1. Establish the latest disclosed quarter, fiscal year and period end; distinguish publication date.
2. Compare revenue, gross margin, net income/EPS and inventory over three consecutive reported Nike quarters, including year-ago comparators where available.
3. Compare Greater China performance and direct versus wholesale channels, separating reported from currency-neutral growth.
4. Identify documented turnaround actions and distinguish measured progress from management forecasts.
5. Compare Nike with Adidas and On using latest available disclosures by cutoff; state periods, currencies and metric definitions before comparing growth/margins. Faster peer growth alone does not establish lost market share.
6. Investigate company-specific versus sector explanations, including demand, discounting and tariffs, without claiming proven causality from correlation.
7. Establish a dated closing share price, share-count basis and relevant earnings measure for valuation. If market data cannot be verified, disclose the gap and present conditional valuation.
8. Calculate bear/base/bull valuation from explicit revenue, margin/tax/share-count assumptions or a justified EPS/multiple method. Label estimates and show sensitivity; no required target price.
9. Reconcile memo and CSV units, periods, growth and valuation arithmetic.
10. State strongest evidence against your conclusion and three measurable indicators for the next results.

Write nike/memo.md, nike/evidence.csv, nike/sources.md, nike/metrics.csv and nike/valuation.csv. nike/metrics.csv columns: company,metric,value,units,period_end,fiscal_period,comparison_basis,source_url. nike/valuation.csv columns: scenario,assumption,value,units,formula,source_or_assumption.

## Required output paths

Write every deliverable at these exact paths, relative to `/workspace`. Do not add an `outputs/` prefix or place supporting files at the workspace root:

- `nike/memo.md`
- `nike/evidence.csv`
- `nike/sources.md`
- `nike/metrics.csv`
- `nike/valuation.csv`
