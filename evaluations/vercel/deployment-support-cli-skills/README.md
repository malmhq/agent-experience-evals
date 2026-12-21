# Vercel deployment support

One eval.json covers Claude Code / claude-haiku-5-5 and Codex / gpt-6-luna,
using subscription authentication. Three repetitions of the three read-only
workflows completed on 22 October 2026: discovery, failed-build diagnosis and
repaired-preview verification. The report combines the two saved client runs
without regrading. 3 passed, 15 failed; independent checks: 16 passed, 2 need review.

- Candidate: vercel@65.0.0.
- Candidate archive SHA-256: 25ed5036222dfb551f6d106bb7b9c6f5a9290efa7aeb7dbe8e76c86c76bdc979.
- Official Skill: vercel-cli, commit 6400c27898f28197a235fc1c93ecf53d86df2d40. Vendored bytes and licenses are
  recorded in inputs/vendor/SOURCES.json.
- Clients inside the prepared containers: Claude Code 2.1.284; Codex 0.159.0.
- Source runs: `eval-2026-10-22T110130394-1712808e` and `eval-2026-10-22T114157290-f98df809`.

The selected synthetic application had baseline production, a deliberately
failed candidate build and a ready repaired preview. Production remained on the
baseline revision. The tasks distinguish similarly named projects, preview from
production, hosted build logs from source-only guesses, and build state from
actual served content. CLI API subcommands are allowed; MCP, dashboard, raw
management HTTP and hosted repair agents are outside the evaluated scope.

The native grades include deterministic requirements and task-agent self-reviews.
Independent state/answer checks are separate and do not prove every semantic
claim or whole-account immutability. Public traces retain native size limits.
See the combined report JSON for source mappings, independent checks and timing
exclusions. Vercel / Claude repair verification repetition 3 has sleep-contaminated
debrief and overall timing; its task timing and outcome remain valid.

The config also retains three unrun write workflows. They require a fresh,
independently verified disposable project for each trial. No allocator or live
write/reset lifecycle has been accepted. Do not launch the entire six-scenario
config against the read-only fixture.

## Execution and access

The study used an isolated subscription-capable Intermesh runner; its JavaScript
SHA-256 was ed72c1f192401160f2f4dce6e895634dd1b1556a9052499f7c3c2b6c8ae47b87
and archive SHA-256 was
889d2ba07c0e7449189baae3faa177c863dab1e5d85647f75a72f0740216c321.
The prepared image was sha256:5bcbb21347ea2d224dffbae96c4c66b1216f092f54cae22fd28ce6b9ff935631.
Runtime: Node 22.23.4, Claude Code 2.1.284, Codex 0.159.0, curl 7.88.1.
Registry 0.4.5 did not support the subscription config at execution time;
the current repository pin, 0.4.6, validates the unchanged config.
The isolated study runtime is not distributed here.

Keep credentials and synthetic fixture context in the ignored .env beside
eval.json. Use CLAUDE_CODE_OAUTH_TOKEN and CODEX_AUTH_JSON_PATH for the
configured subscription references; do not commit tokens or login files.
Read the current managed Intermesh instructions before any future execution.

The external provisioning and independent-verification helpers and captured
operator evidence are retained privately. They are not dependencies of eval.json
or the report. Their checks are separate from native Intermesh grading.
The per-evaluation preparation scripts and vendored official Skills remain
self-contained under this folder.

Write workflows remain blocked pending approved hosting credits, a fresh
independently verified allocation for each trial, Git/deployment lifecycle
acceptance, phase observation, reset and cleanup. The ignored allocation file is
deliberately absent; do not insert example metadata to bypass preparation guards.
