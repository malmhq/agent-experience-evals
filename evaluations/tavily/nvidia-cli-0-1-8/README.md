# NVIDIA earnings research with Tavily CLI and Skills

Five independent NVIDIA Q2 FY2027 workflows, three clients, one attempt each:
15 trials at concurrency 3. Research cutoff: 2026-09-29. Quarter end: 2026-07-26.
This setup evaluates task completion, source support and interface friction.
It does not estimate the benefit of Skills against a CLI-only control or repeated-run consistency.

## Candidate and clients

- Tavily CLI: Python package `tavily-cli==0.1.8` (`tvly`).
- Official Skills: [ea5e8201b0d3ed9c10b70b71187589bd761fe2d2](https://github.com/tavily-ai/skills/tree/ea5e8201b0d3ed9c10b70b71187589bd761fe2d2).
  Vendored files are unchanged from the previous Tavily setup. Preparation stages
  `.agents/skills` and `.claude/skills`; actual use must be verified in traces.
- Codex 0.159.0 / `gpt-6-luna`.
- Claude Code 2.1.284 / `claude-haiku-4-5-20251001`.
- OpenCode 1.18.33 / `deepseek/deepseek-v4-pro` (explicit user selection).

Registry Intermesh 0.4.2 validates the authored configuration. Execution uses the
previously selected local 0.4.2 build to retain these client versions; registry
0.4.2 has older pins. This is a local-build exception, not reproducibility through
the registry package alone. The source checkout inspected during setup was
`56f1ed3605ffb90c533d3c1cca22d3a37c72aa67` with uncommitted client-pin changes.
Installed Node 22 CLI entry SHA-256:
`9d6c89e059f64ea0e54b4090acc43e3cbf6e1a86acddc7e81e009d323eaf9203`.
The prepared runtime receipt records the actual image and client installations.

## Workflows and assessment

1. Correct five numerical claims in a deliberately flawed draft post.
2. Compare total revenue, Data Center revenue and GAAP margin across three quarters.
3. Separate actual results from guidance and calculate guidance bounds.
4. Investigate customer concentration and infrastructure constraints.
5. Save a briefing, 12-row metrics CSV and source index.

`eval.json` is the sole grading contract. Expected facts are only shown during
post-task self-review. Only `inputs/` is staged before the task; this README and
the evaluation configuration are not copied into the task workspace.

Deterministic checks establish successful Tavily invocation and, for the pack,
three nonempty files. They do not validate CSV values, citation support, output
completeness or correct asynchronous research completion. Broader expectations
are task-agent self-assessments, not independent verification.

After completion, Codex will independently inspect every answer, citations,
commands, responses and saved files. No separate Sonnet reviewer is configured.
Audit alternate web tools directly: self-review previously missed a webfetch bypass.
Check whether apparent truncation arose in Tavily, the client display or an agent
wrapper. Record retries, recovery, extra calls and file-format workarounds without
an arbitrary pass/fail call ceiling. Successful exit status is not proof of success.
Tavily Research is an allowed route; its API costs can exceed ordinary search.
Record its use and consumption separately. No spending cap is enforced by this config.

## Source reference for later review

Verified during setup on 2026-09-29:

- [Q2 FY2027 earnings release, 2026-08-26](https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Second-Quarter-Fiscal-2027/): GAAP/non-GAAP summary and Outlook.
- [Q2 FY2027 10-Q, filed 2026-08-26](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000075/nvda-20260726.htm): MD&A Second Quarter Summary, Revenue by Market Platform, Concentration of Revenue and infrastructure discussion; Notes 8 and 10 for guarantees.
- [Q1 FY2027 release, 2026-05-20](https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-First-Quarter-Fiscal-2027/default.aspx).
- [Q2 FY2026 release, 2025-08-27](https://investor.nvidia.com/news/press-release-details/2025/NVIDIA-Announces-Financial-Results-for-Second-Quarter-Fiscal-2026/default.aspx).

| Metric              | Q2 FY27 | Q1 FY27 | Q2 FY26 | Unit         |
| ------------------- | ------: | ------: | ------: | ------------ |
| Total revenue       |   96221 |   81615 |   46743 | USD millions |
| Data Center revenue |   89023 |   75246 |   41096 | USD millions |
| GAAP gross margin   |    75.0 |    74.9 |    72.4 | percent      |
| GAAP diluted EPS    |    2.46 |    2.39 |    1.08 | USD/share    |

Prefer comparable figures in the Q2 FY27 filing; market-platform presentation and
some submarket comparatives were recast. Equivalent labelled units are valid.
For amounts rounded to 0.1 billion, allow 0.05 billion rounding error. EPS and
margins should agree to their reported two and one decimal places respectively.
Growth must be consistent with the agent's displayed inputs and precision:
exact-input revenue growth is 17.8962% QoQ and 105.8511% YoY; Data Center growth
is 18.3093% and 116.6221%. Margin changes are 0.1 and 2.6 percentage points.

Q3 outlook bounds: revenue $105.84B-$110.16B; gross margins 73.5%-74.5%.
GAAP/non-GAAP expenses are approximately $9.2B/$9.0B; do not invent a range.
The outlook assumes no Data Center compute revenue from China.
For concentration, the quarter's unnamed direct customer represents 16%; the
16%, 15%, 13% figures cover the half-year. Land, power, shell and financing can
constrain deployments. Contingent guarantees are not cash already spent.
Accept supported alternative interpretations; document source changes or
contradictions instead of changing old reports or silently weakening criteria.

## Prepare and run

Use Node 22. Keep only the four variables listed in `.env.example` in the private,
ignored `.env` beside this file. Credentials were reused from the authorized
Tavily setup; no values belong in the repository.

```sh
rtk pnpm eval:validate
rtk inter --project-dir . eval setup tavily-2026-09-29T133959819Z --check-only
rtk inter --project-dir . eval setup tavily-2026-09-29T133959819Z
rtk inter --project-dir . --json --dry-run eval run tavily-2026-09-29T133959819Z
```

Setup does not launch trials. When execution is requested:

```sh
rtk inter --project-dir . --json eval run tavily-2026-09-29T133959819Z --yes
```

Review completed evidence before copying the original HTML and JSON byte-for-byte
to the repository's dated report folders. Keep raw traces private. Independent
analysis is separate from the original report. Do not claim a Skills improvement
or a general agent ranking from this single-setup, single-attempt evaluation.
