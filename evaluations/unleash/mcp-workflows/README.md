# Unleash MCP flag-management evaluation

This suite evaluates `@unleash/mcp@0.4.1` against a disposable local Unleash OSS 8.2.0 instance. It carries forward the seven workflows from the earlier Intermesh smoke evaluation, but this repo will produce a new, original run and report. Do not copy the old combined report into this repo as a new result.

The candidate is the pinned npm package. The coding agents are Codex with GPT-6 Luna, OpenCode with DeepSeek V4 Pro, and Claude Code with Haiku 4.5. One repetition of seven scenarios across three agents schedules **21 trials**, sequentially. Codex and Claude use different models from the earlier run, so outcomes are not a like-for-like model comparison.

## Local instance and credentials

This Compose project uses port 4243 and its own PostgreSQL volume; it does not use the older Intermesh smoke instance on port 4242. Start it from this repository:

```sh
docker compose -f .intermesh/evaluations/unleash-2026-09-29T130615831Z/compose.yaml up -d --wait
```

Open `http://localhost:4243` and sign in to the local development instance (`admin` / `unleash4all`). Create a short-lived personal access token with permission to manage flags in the `default` project. The interactive `eval setup` command can collect `UNLEASH_PAT`, `OPENAI_API_KEY`, `DEEPSEEK_API_KEY`, and `ANTHROPIC_API_KEY` privately into the ignored `.intermesh/evaluations/unleash-2026-09-29T130615831Z/.env`; `.env.example` lists names only. Do not commit real values or paste them into agent chat.

Before preparation, check the host health endpoint, confirm the PAT can access the Admin API, and confirm a container can reach `http://host.docker.internal:4243/health`. A configured key alone does not prove authentication or provider balance.

## What the suite covers

The seven tasks cover reading current exposure, creating a disabled release flag, increasing a constrained rollout, targeting two internal users, diagnosing unexpected access, disabling an incident flag, and retiring a completed release. Prompts state user goals, not tool sequences. The exact expected fixture values live in `eval.json` and `seed-demo.sh`.

Each trial runs `seed-demo.sh` before its task. It archives active `intermesh-eval-search-*` flags left by earlier trials, then resets six named disposable flags. Concurrency stays at one so trials cannot change the same local instance simultaneously. The script does not print the PAT. Destroying this dedicated Compose volume after the run removes all evaluation data.

Deterministic requirements check recorded MCP calls, their outcomes, and provisional call budgets. Post-task expectation reviews assess the final answer, whether MCP alone was sufficient, and preservation of unrelated state. Those reviews are agent self-assessment, not independent proof. A failed scenario does not by itself establish an MCP defect; inspect retained calls and responses before making a public claim.

## Prepare, then run separately

From this repository, using its pinned `@malmhq/intermesh-cli@0.4.2`:

```sh
pnpm eval:validate
pnpm exec inter --project-dir . eval setup unleash-2026-09-29T130615831Z --check-only
pnpm exec inter --project-dir . eval setup unleash-2026-09-29T130615831Z
pnpm exec inter --project-dir . --json --dry-run eval run unleash-2026-09-29T130615831Z
```

These steps validate and prepare the candidate; they do not execute the 21 paid trials. When explicitly authorized, use the same pinned runner to start the evaluation. Review the completed HTML and JSON for private data and misleading claims before copying their original bytes to `reports/evaluations/<evaluation>-<run-timestamp>/`. Keep raw traces and `.env` outside Git.

After the run, stop the disposable instance. Only when its data is no longer needed, remove its volume with `docker compose -f .intermesh/evaluations/unleash-2026-09-29T130615831Z/compose.yaml down -v`.
