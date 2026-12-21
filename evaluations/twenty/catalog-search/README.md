# Twenty PR #26501 local MCP evaluation

Candidate: UditSinghChauhan/twenty@05d565a58b81bff74b12c5a2b950e832869dcdc2 (`fix/mcp-catalog-discovery-overhead-26368`). This is the rebased PR head checked on 2026-09-26. It improves the default meta-tool mode; the MCP URL has no `?mode=direct`.

This is an unreleased commit after Twenty v2.42.0; the commit is the exact version pin.

The candidate runs in the isolated `twenty-pr26501-eval` Docker Compose project on port 3004. Its database is restored from the private 2026-09-25 CRM snapshot (SHA-256 `5c217722761427f7465d45b04fce5c8038fd2f83ca5132340c4a8010727777c3`) used for the saved main and direct-mode runs. Never connect it to the production database.

This config copies the six read-only scenarios, three agent/model combinations, three repetitions, and concurrency three: 54 scheduled attempts. The scenarios, agents, and repetitions match `twenty-2026-09-25T160039212Z`. The local `.env` holds credentials and must stay outside Git. The Twenty API key expires on 2026-10-02.

The saved main baseline is pinned at `3003e157f5a0dfe0de2c2529c28d8a0ed04169c3`, 51 commits before this PR's current base. Compare results with that version difference in mind.

Setup verified on 2026-09-26: the image `local/twenty-pr26501:05d565a5` built from the pinned head; the isolated database restored 169 Opportunity rows and upgraded successfully (6 workspaces succeeded, 0 failed); `/healthz` returned 200; authenticated MCP `initialize`, catalog query, and object-metadata calls succeeded. Intermesh prepared the candidate and reported a ready dry run of 54 attempts at concurrency three with no blockers.

The first run (`eval-2026-09-26T081930109-cf8617a0`) completed 52 attempts; DeepSeek HTTP 402 interrupted two OpenCode attempts. A second run (`eval-2026-09-26T093848250-f58fcd20`) repeated only those two tasks against the same pinned candidate, CRM snapshot, model, prompts, and checks. One retry passed and one failed. The single [current comparison](../../../reports/comparisons/twenty-catalog-search-2026-09-26T093848250Z/results.html) and [results JSON](../../../reports/comparisons/twenty-catalog-search-2026-09-26T093848250Z/results.json) combine the original 54 slots with those two outcomes replaced: 32 passed, 21 failed, 1 unassessable. The JSON records each slot's source run and trial. This is a two-run comparison, not one Intermesh run; raw Harbor evidence and credentials remain outside Git.
