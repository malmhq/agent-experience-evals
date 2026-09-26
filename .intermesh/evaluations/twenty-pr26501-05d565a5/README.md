# Twenty PR #26501 local MCP evaluation

Candidate: UditSinghChauhan/twenty@05d565a58b81bff74b12c5a2b950e832869dcdc2 (`fix/mcp-catalog-discovery-overhead-26368`). This is the rebased PR head checked on 2026-09-26. It improves the default meta-tool mode; the MCP URL has no `?mode=direct`.

The candidate runs in the isolated `twenty-pr26501-eval` Docker Compose project on port 3004. Its database is restored from the private 2026-09-25 CRM snapshot (SHA-256 `5c217722761427f7465d45b04fce5c8038fd2f83ca5132340c4a8010727777c3`) used for the saved main and direct-mode runs. Never connect it to the production database.

This config copies the six read-only scenarios, three agent/model combinations, three repetitions, and concurrency three: 54 scheduled attempts. The scenarios, agents, and repetitions match `twenty-main-3003e157`. The local `.env` holds credentials and must stay outside Git. The Twenty API key expires on 2026-10-02.

The saved main baseline is pinned at `3003e157f5a0dfe0de2c2529c28d8a0ed04169c3`, 51 commits before this PR's current base. Compare results with that version difference in mind.

Setup verified on 2026-09-26: the image `local/twenty-pr26501:05d565a5` built from the pinned head; the isolated database restored 169 Opportunity rows and upgraded successfully (6 workspaces succeeded, 0 failed); `/healthz` returned 200; authenticated MCP `initialize`, catalog query, and object-metadata calls succeeded. Intermesh prepared the candidate and reported a ready dry run of 54 attempts at concurrency three with no blockers.

The first run (`eval-2026-09-26T081930109-cf8617a0`) finished with an incomplete-trial outcome: 52 executions completed and two OpenCode executions stopped when DeepSeek returned HTTP 402 "Insufficient Balance." The report records 31 passed, 20 failed, and 3 unassessable results across all 54 attempts. Treat the two provider failures as execution errors, not CRM task failures. Reviewed copies of the HTML report and results JSON are in `reports/evaluations/twenty-pr26501-05d565a5/`; raw Harbor evidence and credentials remain outside Git.

The recovery run (`eval-2026-09-26T093848250-f58fcd20`) repeated only those two OpenCode tasks after DeepSeek balance became available. It completed with one pass (follow-up priorities) and one genuine task failure (outreach readiness: the agent overlooked usable LinkedIn contact links). Its standalone report and JSON are under `reports/evaluations/twenty-pr26501-05d565a5/recovery/`. The [reconciled report](../../../reports/evaluations/twenty-pr26501-05d565a5/reconciled/results.html) and companion JSON present the original 54 slots with those two outcomes replaced: 32 passed, 21 failed, 1 unassessable. This is a two-run comparison, not a single Intermesh run. Original files remain unchanged; `scripts/reconcile-twenty-pr26501.py` verifies matching candidate interface, model, prompts, and requirements before regenerating it.
