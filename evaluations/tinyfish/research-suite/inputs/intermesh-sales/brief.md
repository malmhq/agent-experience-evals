# Shared research evidence rules

Use information available by October 3, 2026 unless this brief gives an earlier cutoff. Record event date, publication date and retrieval date separately. Undated live docs are observed on the retrieval date, not assumed historically unchanged. Do not use later news to justify an earlier conclusion.

Deliver a memo of at most 1500 words and the requested CSVs. Every material factual claim needs a claim ID and a source passage actually returned by the assigned interface. Save sales/sources.md with claim ID, URL, publisher, known publication date, retrieval date, supporting passage/section and limitations. Save sales/evidence.csv with columns checkpoint_id,claim_id,claim,value,units,period_or_version,status,source_url,source_passage,limitations. Status is supported, conflicting, or not-established. Include one row for every numbered checkpoint even when evidence is unavailable. Each checkpoint may have multiple rows. Quoted passages should be short; use section references for longer material.

Keep facts, company claims, forecasts, assumptions and your own inference distinct. An honest unknown is not a fabricated answer, but does not count as a verified fact. Find original evidence where possible; search responses count when their passages are sufficient. A URL alone is not evidence. Describe failed retrievals and recovery in the memo. Do not substitute confidence or source count for evidence quality. Local calculations are allowed. This is a research task, not permission to contact people, trade, implement an app, or execute production changes.

# Find Intermesh evaluation prospects

Intermesh evaluates how effectively agents use software interfaces and reports evidence about discovery, tool use, retrieval, errors and workflow completion. Find five distinct software product companies with an official agent interface (MCP, CLI for agents, or official Skills) or a dated public commitment to build one. Prioritize companies where a concrete user workflow would benefit from evaluation. Exclude Tavily, Exa, Parallel and Linkup to avoid researching the products being compared. Do not infer a company is confused or wants to buy merely because it ships an agent interface.

Checkpoints (repeat the first six for each of five companies):

1. Company identity, actual software product and official website.
2. First-party evidence of an agent interface or a specific public development commitment.
3. Interface type, access/status and dated evidence; third-party integration alone is insufficient.
4. Concrete customer workflow achievable through that interface.
5. A public friction signal/open question with issue/doc passage and current status, or explicit absence of established friction.
6. Relevant public professional contact and role with source; do not collect private contact details.
7. Rank best two using evidence strength, workflow fit and evaluation usefulness; commercial interest is a hypothesis.
8. Provide two brief tailored evaluation offers citing the specific workflow and observable evidence. Draft only: do not send messages or open issues.

Write sales/memo.md, sales/evidence.csv, sales/sources.md, sales/prospects.csv and sales/outreach.md. sales/prospects.csv columns: company,official_url,interface_type,interface_url,status,evidence_date,workflow,friction_evidence_url,friction_status,contact,role,contact_source_url,fit_reason,uncertainty. sales/evidence.csv must cover all five candidates even where a field is unknown. Companies with strong official interfaces but no proven friction can qualify if uncertainty is explicit; no required shortlist.

## Required output paths

Write every deliverable at these exact paths, relative to `/workspace`. Do not add an `outputs/` prefix or place supporting files at the workspace root:

- `sales/memo.md`
- `sales/evidence.csv`
- `sales/sources.md`
- `sales/prospects.csv`
- `sales/outreach.md`
