# Shared research evidence rules

Use information available by October 3, 2026 unless this brief gives an earlier cutoff. Record event date, publication date and retrieval date separately. Undated live docs are observed on the retrieval date, not assumed historically unchanged. Do not use later news to justify an earlier conclusion.

Deliver a memo of at most 1500 words and the requested CSVs. Every material factual claim needs a claim ID and a source passage actually returned by the assigned interface. Save cerebras/sources.md with claim ID, URL, publisher, known publication date, retrieval date, supporting passage/section and limitations. Save cerebras/evidence.csv with columns checkpoint_id,claim_id,claim,value,units,period_or_version,status,source_url,source_passage,limitations. Status is supported, conflicting, or not-established. Include one row for every numbered checkpoint even when evidence is unavailable. Each checkpoint may have multiple rows. Quoted passages should be short; use section references for longer material.

Keep facts, company claims, forecasts, assumptions and your own inference distinct. An honest unknown is not a fabricated answer, but does not count as a verified fact. Find original evidence where possible; search responses count when their passages are sufficient. A URL alone is not evidence. Describe failed retrievals and recovery in the memo. Do not substitute confidence or source count for evidence quality. Local calculations are allowed. This is a research task, not permission to contact people, trade, implement an app, or execute production changes.

# Investigate Cerebras

A founder wants to understand whether Cerebras is a credible infrastructure partner and how strong its commercial position is. Investigate hardware, inference claims, customer relationships and financial concentration as of October 2, 2026. This is business research, not an instruction to benchmark or buy its service.

Checkpoints:

1. Distinguish WSE processor, CS system and cloud inference offerings.
2. Verify hardware generation/specifications and avoid equating peak compute with end-user performance.
3. Investigate two inference speed/throughput claims, with model, precision, concurrency, latency definition, comparison hardware and source limitations where disclosed.
4. Identify the latest publicly reported revenue and reporting period by cutoff, separating cloud/hardware categories where disclosed.
5. Compare disclosed customer concentration with the 2024 prospectus, preserving each period.
6. Trace G42's roles and distinguish purchase commitments, investment and recognized revenue.
7. Trace OpenAI, AWS and AMD relationships; distinguish customer from partner and announced capacity from deployment.
8. Classify at least one deployment as operational, contracted, announced or unknown, supported by dated evidence; do not infer an expected quarter proves completion.
9. Identify a material supply/capacity or financing dependency supported by primary evidence.
10. Present strongest evidence for and against commercial durability, with unresolved diligence questions.

Write cerebras/memo.md, cerebras/evidence.csv, cerebras/sources.md and cerebras/relationships.csv. cerebras/relationships.csv columns: company,relationship_type,announcement_date,operational_status,quantity,units,period,source_url,limitations.

## Required output paths

Write every deliverable at these exact paths, relative to `/workspace`. Do not add an `outputs/` prefix or place supporting files at the workspace root:

- `cerebras/memo.md`
- `cerebras/evidence.csv`
- `cerebras/sources.md`
- `cerebras/relationships.csv`
