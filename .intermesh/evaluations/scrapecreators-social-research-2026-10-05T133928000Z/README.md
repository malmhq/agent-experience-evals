# ScrapeCreators: social research MCP evaluation

Seven public-data scenarios, three clients, one attempt: 21 trials. Concurrency 2 per provider; all four would total 84 trials and up to 8 concurrent trials. Setup does not launch a paid run.

## Interface

Official interface: https://docs.scrapecreators.com/integrations/mcp/
Hosted endpoint: https://api.scrapecreators.com/mcp. Deployment revision is not pinnable; capture tools/list at preparation and retain the run identity.

Clients/models: Codex gpt-6-luna, Claude Code claude-haiku-4-5-20251001, OpenCode deepseek/deepseek-v4-pro. Runner: locally rebuilt global Intermesh CLI (source 3868ee83caca86cdb3f8cf59249d8c4da65b4640). The registry pin is 0.4.5 but lacks the report fix; use `inter`, not `pnpm exec inter`, for this documented local exception. ENABLE_TOOL_SEARCH=true. Container client versions are determined by that runner and must be verified in the prepared runtime; not asserted to be latest.

## Scope and checks

All four providers have byte-identical scenario briefs. Discovery, direct public records, comments and transcripts where supported; no scheduled monitoring, publishing, private account access or delegated research. Sample targets and fixed call ceilings are in each brief/config. MCP alone is the baseline; provider Skills are not staged in this suite.

Deterministic checks cover nonempty files and the recorded call ceiling. Review expectations are agent self-assessments, not independent factual grading. No provider-quality ranking is justified by file checks alone. Reference leads are not a verified answer key. Before a benchmark run, authenticate, capture live tools, smoke overlapping search/record/comment or transcript routes, resolve invalid leads, and independently verify anchor records and passages. Record unsupported coverage rather than silently replacing MCP with REST.

The CR7 scenario provisionally targets the reported September 30 camp-departure controversy; exact incident awaits user confirmation. Paris allegations are leads, not confirmed criminal findings. Official-policy/technical verification is outside this social-record scope.

## Credentials and readiness

Required provider key: SCRAPECREATORS_API_KEY. Model credentials are reused in ignored .env with mode 0600. Provider credentials are configured. A Meta-glasses Codex/Luna pilot completed earlier. The revised seven-scenario configuration is prepared and its dry run passes. No new paid trials were started. Credits still need topping up/rechecking before the full launch. Independent pilot findings, runner verification and reporting instructions are in [the review notes](../../../docs/evaluations/social-research-suite-review.md).

From the repository root:

```sh
rtk inter --project-dir . eval setup scrapecreators-social-research-2026-10-05T133928000Z --check-only
rtk inter --project-dir . eval setup scrapecreators-social-research-2026-10-05T133928000Z
rtk inter --json --dry-run --project-dir . eval run scrapecreators-social-research-2026-10-05T133928000Z
```

Normal setup can privately prompt for the key. Alternatively, when authorized, copy only named values from the ignored Intermesh root .env into this eval's ignored .env. Never paste keys into chat or tracked files.
