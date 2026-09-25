# Twenty direct mode MCP evaluation

Candidate: UditSinghChauhan/twenty@9a54a0ab209b51e8ae96ddc601540200f772b7e4 (`feat/mcp-direct-mode-26368`).

The local candidate runs in the isolated `twenty-direct-eval` Docker Compose project on port 3003. Its MCP URL ends in `?mode=direct`. Its database was restored from the same private 2026-09-25 CRM snapshot used for the main baseline (SHA-256 `5c217722761427f7465d45b04fce5c8038fd2f83ca5132340c4a8010727777c3`). Never connect this server to the production database.

The six read-only scenarios, three coding agents, three repetitions, and concurrency of one match `twenty-main-3003e157`. Supply the existing local `TWENTY_EVAL_API_KEY` and model credentials through the process environment. The local Twenty API key expires on 2026-10-02.

The baseline's automated success check names `execute_tool`, which direct mode does not expose. Intermesh 0.4.0 matches one exact MCP tool name, so this config omits that check; the `mcp-sufficiency` review still assesses whether the agent got its evidence through Twenty. The direct branch is also 87 commits behind the pinned main baseline at their common ancestor, so any outcome difference is a branch comparison, not an isolated measure of the mode switch.

Setup check on 2026-09-25: the server is healthy, MCP lists 306 direct tools with object-shaped input schemas, a read-only Opportunity lookup succeeds, and Intermesh reports a ready dry run of 54 attempts at concurrency one. Intermesh 0.4.0 still installs Codex CLI 0.153.4, which logged a missing `gpt-6-luna` metadata warning in the main baseline; update the runner and rerun both candidates before comparing newer Codex behavior.

No evaluation trials have been run for this candidate yet. When ready, run `pnpm exec inter --project-dir . eval run twenty-direct-9a54a0ab` from this repository. Keep credentials and raw run evidence outside Git.
