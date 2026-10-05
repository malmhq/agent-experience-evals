# Tavily CLI and Agent Skills evaluation

This evaluation tests Tavily CLI 0.1.8 with the official Agent Skills from
[revision ea5e8201](https://github.com/tavily-ai/skills/commit/ea5e8201b0d3ed9c10b70b71187589bd761fe2d2).
Agents use Tavily to research the independent
[Claude Platform documentation](https://platform.claude.com/docs/en/home).
The Skills are copied into each trial workspace for Codex, Claude Code, and
OpenCode.

Five read-only workflows cover claim verification, an implementation brief,
an offline documentation pack, a batch-processing decision, and a tool-use
troubleshooting note. Three clients run each workflow once: 15 trials at
concurrency 3. Final-answer expectations are agent self-reviews; review the
saved traces before treating an answer as factually correct.

Use Node 22 and pnpm 11.21.0. Keep the four values named in
[.env.example](./.env.example) in a private, ignored `.env` beside
`eval.json`. `TAVILY_API_KEY` is needed for crawling and reliable repeated
calls. Do not commit credentials.

```sh
pnpm install --frozen-lockfile
pnpm eval:validate
inter --project-dir . eval setup tavily-2026-09-29T125046335Z
inter --project-dir . --json --dry-run eval run tavily-2026-09-29T125046335Z
```

The installed local Intermesh 0.4.2 build prepares Claude Code 2.1.284,
Codex 0.159.0, and OpenCode 1.18.33. The registry-published 0.4.2 package
still has older client pins, so the exact agent image requires this local
build until the updated pins are published.

When the dry run says ready, run the evaluation from this repository:

```sh
inter --project-dir . eval run tavily-2026-09-29T125046335Z
```

Record the CLI and Skills revisions, run date, and source URLs when reviewing
the results. Raw traces and credentials stay outside Git; publish only the
reviewed original `results.json` and `results.html` pair.
