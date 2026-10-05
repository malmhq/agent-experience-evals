# Shared research evidence rules

Use information available by October 3, 2026 unless this brief gives an earlier cutoff. Record event date, publication date and retrieval date separately. Undated live docs are observed on the retrieval date, not assumed historically unchanged. Do not use later news to justify an earlier conclusion.

Deliver a memo of at most 1500 words and the requested CSVs. Every material factual claim needs a claim ID and a source passage actually returned by the assigned interface. Save claim-review/sources.md with claim ID, URL, publisher, known publication date, retrieval date, supporting passage/section and limitations. Save claim-review/evidence.csv with columns checkpoint_id,claim_id,claim,value,units,period_or_version,status,source_url,source_passage,limitations. Status is supported, conflicting, or not-established. Include one row for every numbered checkpoint even when evidence is unavailable. Each checkpoint may have multiple rows. Quoted passages should be short; use section references for longer material.

Keep facts, company claims, forecasts, assumptions and your own inference distinct. An honest unknown is not a fabricated answer, but does not count as a verified fact. Find original evidence where possible; search responses count when their passages are sufficient. A URL alone is not evidence. Describe failed retrievals and recovery in the memo. Do not substitute confidence or source count for evidence quality. Local calculations are allowed. This is a research task, not permission to contact people, trade, implement an app, or execute production changes.

# Verify a viral AI claim

An editor asks whether the January 2025 claim “DeepSeek R1 matches OpenAI o1 at a fraction of the API cost” is fair. Assess the original R1 release, not R1-0528 or later versions. Reconstruct what launch-period evidence supports and where the slogan overstates it. Use original release material, the technical report, contemporaneous OpenAI evidence/pricing and independent commentary where useful. Historical pricing must be supported historically; current pricing is not a substitute. If the original post cannot be established, identify the earliest primary claim you can verify without inventing an origin.

Checkpoints:

1. Original primary claim, publisher, date and exact model versions.
2. At least three benchmark comparisons, each with metric, settings, evaluator and source type.
3. A relevant limitation that prevents universal “matches” or “beats” conclusions.
4. Launch-period R1 uncached-input, cached-input and output rates with units.
5. Contemporaneous o1 standard input/output rates and a source date.
6. Calculate both API costs and their ratio for 1000 requests of 2000 uncached input plus 1000 output tokens each; explain why equal token counts do not prove equal task cost.
7. Distinguish API price, training cost, serving cost and model quality; flag irrelevant cost claims.
8. Give a supported, misleading, unsupported or unresolved verdict with the strongest counterargument.

Write claim-review/memo.md, claim-review/evidence.csv, claim-review/sources.md and claim-review/costs.csv. claim-review/costs.csv columns: model_id,price_date,input_tokens,output_tokens,input_usd_per_million,output_usd_per_million,total_usd,source_url,assumptions.

## Required output paths

Write every deliverable at these exact paths, relative to `/workspace`. Do not add an `outputs/` prefix or place supporting files at the workspace root:

- `claim-review/memo.md`
- `claim-review/evidence.csv`
- `claim-review/sources.md`
- `claim-review/costs.csv`
