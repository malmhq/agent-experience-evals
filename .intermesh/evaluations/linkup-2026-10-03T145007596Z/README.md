# Linkup model-selection evaluation

One shared investment-assistant model-selection task, three coding clients,
one attempt each, concurrency 1. Planned trials: 3 here, 12 across four providers. The four provider runs start together, allowing up to four trials at once.
No eval has been executed by setup.

Interface: the Linkup MCP tools. CLI source: hosted endpoint; deployment cannot be pinned and may change.
Official Skills: [LinkupPlatform/skills](https://github.com/LinkupPlatform/skills/tree/dfc1d043546537fdd63ec7c39b5828979a5f69b0)
at `dfc1d043546537fdd63ec7c39b5828979a5f69b0`. Selected Skills: linkup-search, linkup-fetch.
Vendored files are unchanged. No LICENSE file exists at this upstream revision; no license grant is inferred.

The shared brief is `inputs/workload.md`, identical in every provider config.
Only this brief and pinned Skill inputs reach trial workspaces. Reviewer-only
reference evidence is in `docs/evaluations/investment-assistant-model-selection.md`.

Original trial runner: local build of Intermesh main at `d4095e9c16266e9cae6d6170a340d49ec741fb97`
(package version still `0.4.3`), installed in this repo from
`/Users/ducngo/.intermesh/runners/intermesh-main-d4095e9c.tgz`. This is an authorized
local-runner exception, not the registry `0.4.3` release. Reproduce by building and
packing that source commit; the local archive path is machine-specific.
It pins Claude Code 2.1.284,
Codex 0.159.0 and OpenCode 1.18.33; these are runner pins, not a claim that clients
are latest. Models: Claude Haiku 4.5, GPT-6-Luna and DeepSeek V4 Pro, using the
same IDs across all providers. Pro preserves the previously chosen working
DeepSeek setup after Flash failed in the earlier eval. No paid reviewer model.

The comparison uses search/page retrieval plus official Skills. Each coding agent
does its own synthesis. Provider research agents and additional model agents are
outside this round, as are HTTP bypasses and runtime upgrades. Some upstream Skills
refer to plugin subagents; the prompt permits reading those Skill files directly
without native plugin activation. Skills loading needs later trajectory confirmation.

The 15-minute target is for the proposed product, not a configurable Intermesh
trial timeout. The 45-call budget is not a dollar cap. USD 300 is the proposed
monthly product model budget, not eval spending. Agent self-reviews contribute
to Intermesh verdicts; they do not independently establish factual correctness.
Review evidence manually before making comparative accuracy claims. One attempt
per cell gives exploratory evidence, not a stable provider ranking.

Required local values: LINKUP_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, DEEPSEEK_API_KEY. Enter missing values privately
through interactive setup; `.env` is eval-local and ignored. Do not commit keys.

```sh
pnpm exec inter --project-dir . eval setup linkup-2026-10-03T145007596Z --check-only
pnpm exec inter --project-dir . eval setup linkup-2026-10-03T145007596Z
pnpm exec inter --project-dir . --json --dry-run eval run linkup-2026-10-03T145007596Z
```

After run authorization, execute from this repo. Review and copy the original
HTML/JSON pair byte-for-byte to `reports/evaluations/linkup-model-selection-<run-timestamp>/`.
Historical Tavily configs/reports remain separate.

Report recovery uses the same main base plus a local redaction fix; see
`docs/evaluations/investment-assistant-model-selection.md` for its archive and provenance.
