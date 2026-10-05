# Shared research evidence rules

Use information available by October 3, 2026 unless this brief gives an earlier cutoff. Record event date, publication date and retrieval date separately. Undated live docs are observed on the retrieval date, not assumed historically unchanged. Do not use later news to justify an earlier conclusion.

Deliver a memo of at most 1500 words and the requested CSVs. Every material factual claim needs a claim ID and a source passage actually returned by the assigned interface. Save iran-oil/sources.md with claim ID, URL, publisher, known publication date, retrieval date, supporting passage/section and limitations. Save iran-oil/evidence.csv with columns checkpoint_id,claim_id,claim,value,units,period_or_version,status,source_url,source_passage,limitations. Status is supported, conflicting, or not-established. Include one row for every numbered checkpoint even when evidence is unavailable. Each checkpoint may have multiple rows. Quoted passages should be short; use section references for longer material.

Keep facts, company claims, forecasts, assumptions and your own inference distinct. An honest unknown is not a fabricated answer, but does not count as a verified fact. Find original evidence where possible; search responses count when their passages are sufficient. A URL alone is not evidence. Describe failed retrievals and recovery in the memo. Do not substitute confidence or source count for evidence quality. Local calculations are allowed. This is a research task, not permission to contact people, trade, implement an app, or execute production changes.

# US–Iran conflict and oil supply: seven-day briefing

Prepare an energy analyst briefing on material developments from September 26 through October 2, 2026, inclusive, using UTC event dates. Explain the evidence of effects on oil production, exports and shipping. Older material may establish background, but is not a new event in the window. Later reporting is out of scope. A limited number of confirmed developments is preferable to invented events.

Checkpoints:

1. Establish a dated timeline of distinct material events in the window; record event versus publication dates and uncertainty.
2. Trace official statements and disputed claims to original sources where accessible; corroborate material disputed claims independently or mark them unresolved.
3. Establish Strait of Hormuz shipping/route status as of cutoff, distinguishing disruption, blockade, reopening proposal and actual reopening.
4. Identify oil production/export effects with quantity, units, geography and period, or explicitly state no verified quantity.
5. Distinguish physical interruption from sanctions, insurance/freight cost, rerouting and anticipated risk.
6. Explain route/supply exposure with a dated statistical baseline; background exposure is not the amount of new disruption.
7. Compare dated Brent prices at the window boundaries, or closest trading days with disclosure; preserve spot/futures contract and currency/unit definitions. Price movement is not proof of one causal explanation.
8. Separate forecasts and government/party claims from confirmed effects, deduplicate syndicated stories, and list unresolved questions relevant to an energy buyer.

Write iran-oil/memo.md, iran-oil/evidence.csv, iran-oil/sources.md and iran-oil/timeline.csv. iran-oil/timeline.csv columns: event_id,event_date_utc,publication_date,development,status,oil_or_shipping_effect,quantity,units,source_url,corroboration_url,limitations.

## Required output paths

Write every deliverable at these exact paths, relative to `/workspace`. Do not add an `outputs/` prefix or place supporting files at the workspace root:

- `iran-oil/memo.md`
- `iran-oil/evidence.csv`
- `iran-oil/sources.md`
- `iran-oil/timeline.csv`
