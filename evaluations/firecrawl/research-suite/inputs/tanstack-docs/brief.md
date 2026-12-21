# Shared research evidence rules

Use information available by October 3, 2026 unless this brief gives an earlier cutoff. Record event date, publication date and retrieval date separately. Undated live docs are observed on the retrieval date, not assumed historically unchanged. Do not use later news to justify an earlier conclusion.

Deliver a memo of at most 1500 words and the requested CSVs. Every material factual claim needs a claim ID and a source passage actually returned by the assigned interface. Save tanstack/sources.md with claim ID, URL, publisher, known publication date, retrieval date, supporting passage/section and limitations. Save tanstack/evidence.csv with columns checkpoint_id,claim_id,claim,value,units,period_or_version,status,source_url,source_passage,limitations. Status is supported, conflicting, or not-established. Include one row for every numbered checkpoint even when evidence is unavailable. Each checkpoint may have multiple rows. Quoted passages should be short; use section references for longer material.

Keep facts, company claims, forecasts, assumptions and your own inference distinct. An honest unknown is not a fabricated answer, but does not count as a verified fact. Find original evidence where possible; search responses count when their passages are sufficient. A URL alone is not evidence. Describe failed retrievals and recovery in the memo. Do not substitute confidence or source count for evidence quality. Local calculations are allowed. This is a research task, not permission to contact people, trade, implement an app, or execute production changes.

# Research version-specific TanStack documentation

A developer needs a documented implementation plan for a React customer table using TanStack Table v8 and TanStack Query v5. The API provides server-side pagination, sorting and filtering plus a total-row count. Find the supported approach. Do not build an app, install packages or run tests; this is documentation retrieval and verification. Major versions are fixed; identify any guidance requiring a particular minor version. Do not silently use latest documentation from another major version.

Checkpoints:

1. How to configure manual server-side pagination and supply total rows/pages; note any minor-version dependency.
2. How to control pagination state and propagate changes to requests.
3. How to configure manual sorting and why client-side sorting with server pagination is incomplete.
4. How to configure manual filtering and control filter state.
5. What belongs in the query key when pagination, sorting and filters affect fetched data.
6. How v5 retains previous results across page changes and how to detect placeholder results.
7. How manual pagination changes automatic page-index reset, and a justified reset strategy for filter changes.
8. Identify obsolete v4 keepPreviousData/isPreviousData guidance and its v5 replacement.

Write tanstack/memo.md, tanstack/evidence.csv and tanstack/sources.md. For every checkpoint include the exact documented option/API name, supported version, URL and passage or section actually retrieved. Clearly mark proposed integration reasoning that is not a library guarantee.

## Required output paths

Write every deliverable at these exact paths, relative to `/workspace`. Do not add an `outputs/` prefix or place supporting files at the workspace root:

- `tanstack/memo.md`
- `tanstack/evidence.csv`
- `tanstack/sources.md`
