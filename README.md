# Agent Experience Evals

Public [Malm](https://malmhq.com) evaluation configurations for measuring how coding agents (Claude Code, Codex, OpenCode) use real CLIs, MCP servers, and plugins.

## Structure

```text
evaluations/
└── <product>/
    └── <suite>/
        ├── eval.json              # Malm v1 evaluation contract
        ├── .malm/eval.lock.json   # Optional lock file from `malm eval setup`
        ├── inputs/                # Optional scenario files or setup scripts
        └── README.md              # Optional scope & setup notes
```

This repository contains **only declarative evaluation configurations** powered by `@malmhq/malm` — no custom code and no committed static report bundles.

## Quick start

```sh
pnpm install
pnpm check     # Validate all evaluations with `malm format --check`
pnpm format    # Format all evaluations in place with `malm format`
```

To set up and run an evaluation against Malm:

```sh
pnpm exec malm eval setup --config evaluations/<product>/<suite>/eval.json
pnpm exec malm eval execute --evaluation <id> --dry-run
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [AGENTS.md](./AGENTS.md) for authoring guidelines.

## Evaluated products

<!-- PRODUCTS:START -->
| Product | Suites |
| :--- | :--- |
| [`bankmcp`](./evaluations/bankmcp) | [`bankmcp`](./evaluations/bankmcp/bankmcp/eval.json) |
| [`brave`](./evaluations/brave) | [`research-suite`](./evaluations/brave/research-suite/eval.json) |
| [`cloudflare`](./evaluations/cloudflare) | [`deployment-support-cli-skills`](./evaluations/cloudflare/deployment-support-cli-skills/eval.json), [`mcp`](./evaluations/cloudflare/mcp/eval.json) |
| [`easypeasy`](./evaluations/easypeasy) | [`norwegian-accounting-v2`](./evaluations/easypeasy/norwegian-accounting-v2/eval.json) |
| [`exa`](./evaluations/exa) | [`model-selection`](./evaluations/exa/model-selection/eval.json), [`research-suite`](./evaluations/exa/research-suite/eval.json) |
| [`firecrawl`](./evaluations/firecrawl) | [`research-suite`](./evaluations/firecrawl/research-suite/eval.json) |
| [`found62-fixture`](./evaluations/found62-fixture) | [`found62-workload-fixture`](./evaluations/found62-fixture/found62-workload-fixture/eval.json), [`found63-linear-tasks`](./evaluations/found62-fixture/found63-linear-tasks/eval.json) |
| [`githits`](./evaluations/githits) | [`cli`](./evaluations/githits/cli/eval.json), [`mcp`](./evaluations/githits/mcp/eval.json) |
| [`github-cli`](./evaluations/github-cli) | [`workflows`](./evaluations/github-cli/workflows/eval.json) |
| [`invoice-ninja`](./evaluations/invoice-ninja) | [`readonly-comparison-v1`](./evaluations/invoice-ninja/readonly-comparison-v1/eval.json) |
| [`keenable`](./evaluations/keenable) | [`research-suite`](./evaluations/keenable/research-suite/eval.json) |
| [`lightdash`](./evaluations/lightdash) | [`sales-comparison-2026-10-21`](./evaluations/lightdash/sales-comparison-2026-10-21/eval.json) |
| [`linkup`](./evaluations/linkup) | [`model-selection`](./evaluations/linkup/model-selection/eval.json), [`research-suite`](./evaluations/linkup/research-suite/eval.json) |
| [`matomo`](./evaluations/matomo) | [`mcp-local-baseline`](./evaluations/matomo/mcp-local-baseline/eval.json) |
| [`metabase`](./evaluations/metabase) | [`mcp-sample-database`](./evaluations/metabase/mcp-sample-database/eval.json), [`sales-comparison-2026-10-21`](./evaluations/metabase/sales-comparison-2026-10-21/eval.json) |
| [`netlify`](./evaluations/netlify) | [`deployment-support-cli-skills`](./evaluations/netlify/deployment-support-cli-skills/eval.json), [`deployment-support-cli-skills-2`](./evaluations/netlify/deployment-support-cli-skills-2/eval.json) |
| [`nimble`](./evaluations/nimble) | [`research-suite`](./evaluations/nimble/research-suite/eval.json) |
| [`octen`](./evaluations/octen) | [`research-suite`](./evaluations/octen/research-suite/eval.json) |
| [`parallel`](./evaluations/parallel) | [`model-selection`](./evaluations/parallel/model-selection/eval.json), [`research-suite`](./evaluations/parallel/research-suite/eval.json) |
| [`penpot`](./evaluations/penpot) | [`mcp-design-flows`](./evaluations/penpot/mcp-design-flows/eval.json) |
| [`railway`](./evaluations/railway) | [`cli`](./evaluations/railway/cli/eval.json), [`deployment-support-cli-skills`](./evaluations/railway/deployment-support-cli-skills/eval.json), [`mcp`](./evaluations/railway/mcp/eval.json) |
| [`scrapecreators`](./evaluations/scrapecreators) | [`social-research-suite`](./evaluations/scrapecreators/social-research-suite/eval.json) |
| [`slashinfra`](./evaluations/slashinfra) | [`si-cli-0-1-4-onboarding-and-claude-code-setup`](./evaluations/slashinfra/si-cli-0-1-4-onboarding-and-claude-code-setup/eval.json), [`si-cli-0-11-0-discovery-selection-access-and-success`](./evaluations/slashinfra/si-cli-0-11-0-discovery-selection-access-and-success/eval.json) |
| [`snaptrade`](./evaluations/snaptrade) | [`brokerage-app-build`](./evaluations/snaptrade/brokerage-app-build/eval.json), [`cli`](./evaluations/snaptrade/cli/eval.json), [`mcp`](./evaluations/snaptrade/mcp/eval.json) |
| [`socialcrawl`](./evaluations/socialcrawl) | [`social-research-suite`](./evaluations/socialcrawl/social-research-suite/eval.json) |
| [`socialfetch`](./evaluations/socialfetch) | [`social-research-suite`](./evaluations/socialfetch/social-research-suite/eval.json) |
| [`sociavault`](./evaluations/sociavault) | [`social-research-suite`](./evaluations/sociavault/social-research-suite/eval.json) |
| [`sure`](./evaluations/sure) | [`mcp-finnish-household`](./evaluations/sure/mcp-finnish-household/eval.json) |
| [`tavily`](./evaluations/tavily) | [`cli-0-1-8`](./evaluations/tavily/cli-0-1-8/eval.json), [`model-selection`](./evaluations/tavily/model-selection/eval.json), [`nvidia-cli-0-1-8`](./evaluations/tavily/nvidia-cli-0-1-8/eval.json), [`research-suite`](./evaluations/tavily/research-suite/eval.json) |
| [`tinyfish`](./evaluations/tinyfish) | [`research-suite`](./evaluations/tinyfish/research-suite/eval.json) |
| [`twenty`](./evaluations/twenty) | [`catalog-search`](./evaluations/twenty/catalog-search/eval.json), [`direct`](./evaluations/twenty/direct/eval.json), [`main`](./evaluations/twenty/main/eval.json) |
| [`unleash`](./evaluations/unleash) | [`mcp-workflows`](./evaluations/unleash/mcp-workflows/eval.json) |
| [`vercel`](./evaluations/vercel) | [`deployment-support-cli-skills`](./evaluations/vercel/deployment-support-cli-skills/eval.json), [`deployment-support-cli-skills-2`](./evaluations/vercel/deployment-support-cli-skills-2/eval.json) |
| [`you`](./evaluations/you) | [`research-suite`](./evaluations/you/research-suite/eval.json) |
| [`zoho-invoice`](./evaluations/zoho-invoice) | [`readonly-comparison-v1`](./evaluations/zoho-invoice/readonly-comparison-v1/eval.json) |
<!-- PRODUCTS:END -->
