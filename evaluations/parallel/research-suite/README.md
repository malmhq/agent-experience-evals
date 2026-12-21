# Parallel seven-scenario research evaluation

21 planned trials: seven scenarios × three clients × one attempt. Concurrency 2 per provider; four runs together allow eight active trials. Setup does not launch paid trials.

Candidate, endpoint, Skills and clients retain the previously exercised model-selection pins. Vendored Skills/licenses are byte-identical to that setup. The repository currently uses the authorized local runner on main d4095e9c16266e9cae6d6170a340d49ec741fb97 plus the one-file redaction repair, archive intermesh-main-d4095e9c-report-repair.tgz (SHA256 af78208b259a1d8b36babe1cd9f4b133121700fa326fe23c15a8fbdf00beab5a). This is not the registry 0.4.3 release. Clients: Codex 0.159.0, Claude Code 2.1.284, OpenCode 1.18.33; prepared receipts must confirm these. Models: GPT-6-Luna, Haiku 4.5, DeepSeek V4 Pro. These are execution models, distinct from frontier models researched in scenario 1.

Each scenario gets only its own brief plus pinned official Skills. Reviewer references remain in docs/evaluations/search-research-suite.md outside preparation inputs. Search/retrieval only: no delegated research, additional agents, HTTP bypasses, outreach or trades. Skills may recommend excluded routes; report those conflicts separately. Historical report pairs stay unchanged.

Deterministic checks establish recorded search success, file existence and call ceilings. Answer checks are agent self-reviews, not independent truth. Follow the manual claim-level review procedure before public quality rankings. Live pages can drift; pin retrieval dates and preserve responses. Public JSON currently omits task metrics; retain raw Harbor task metrics for comparison.

Commands from this repo:

```sh
rtk pnpm exec inter --project-dir . eval setup parallel-2026-10-04T151004081Z --check-only
rtk pnpm exec inter --project-dir . eval setup parallel-2026-10-04T151004081Z
rtk pnpm exec inter --project-dir . --json --dry-run eval run parallel-2026-10-04T151004081Z
```

Credentials are eval-local and ignored; do not commit them. Read readiness details in the shared suite document. No live credential balance or final research accuracy is proven by a dry run.
