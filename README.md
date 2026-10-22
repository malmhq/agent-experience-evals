![Agents are users too. Open evaluations of the CLIs and MCP servers they use.](docs/assets/banner.png)

<p align="center">
  <a href="https://github.com/themalmicompany/agent-experience-evals/actions/workflows/quality.yml"><img alt="Quality checks" src="https://img.shields.io/github/actions/workflow/status/themalmicompany/agent-experience-evals/quality.yml?branch=main&style=flat-square&label=checks&labelColor=2D2D2D&logo=githubactions&logoColor=white"></a>
  <a href="LICENSE"><img alt="License Apache 2.0" src="https://img.shields.io/badge/license-Apache%202.0-B74747?style=flat-square&labelColor=2D2D2D"></a>
  <img alt="Runtime Node 22 or newer" src="https://img.shields.io/badge/runtime-Node%20%E2%89%A522-3E8B61?style=flat-square&labelColor=2D2D2D&logo=nodedotjs&logoColor=white">
  <a href="https://www.npmjs.com/package/@malmhq/intermesh-cli"><img alt="Intermesh CLI 0.4.5" src="https://img.shields.io/badge/intermesh--cli-0.4.5-9453B8?style=flat-square&labelColor=2D2D2D&logo=npm&logoColor=white"></a>
</p>

<p align="center">
  <a href="#published-evaluations">Results</a> /
  <a href="https://github.com/themalmicompany/agent-experience-evals/issues/new?template=evaluation.yml">Request an evaluation</a> /
  <a href="CONTRIBUTING.md">Contribute</a> /
  <a href="https://github.com/themalmicompany/intermesh">Intermesh</a>
</p>

---

Agent Experience Evals is a public corpus of reproducible evaluations of the
CLI and MCP interfaces that coding agents use. Each evaluation runs realistic
tasks through real agent clients with [Intermesh](https://github.com/themalmicompany/intermesh)
and publishes the reviewed report, including per-trial traces.

## How it works

| Stage   | Location                                            | What it is                                                                 |
| ------- | --------------------------------------------------- | -------------------------------------------------------------------------- |
| Author  | `.intermesh/evaluations/<product>-<UTC timestamp>/` | `eval.json` (the only evaluation contract) plus its inputs and setup notes |
| Run     | `~/.intermesh` (private, never committed)           | Raw evidence, credentials, workspace state                                 |
| Publish | `reports/evaluations/<product>-<UTC timestamp>/`    | Reviewed native export: `results.json`, `report.html`, `traces/*.json`     |
| Compare | `reports/comparisons/<name>/`                       | Derived cross-provider views that cite their source runs                   |
| Index   | `reports/evaluations/catalog.json`                  | Generated run-history index of every published report                      |

Reports are evidence of a completed run, never evaluation input. Published
results are never edited; a correction is a new run.

## Published evaluations

### Search-provider comparison

[Interactive comparison](reports/comparisons/search-research-suite-2026-10-04/results.html) ·
[JSON](reports/comparisons/search-research-suite-2026-10-04/results.json)

210 trials: seven research workflows, ten search providers, three agent
clients. One current report per provider; eight were refreshed on October 12
([refresh notes](docs/evaluations/search-refresh-2026-10-12/README.md)).

| Provider  | Report                                                                 | Results                                                                  | Setup                                                                         |
| --------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Tavily    | [Report](reports/evaluations/tavily-2026-10-12T181409Z/report.html)    | [Results](reports/evaluations/tavily-2026-10-12T181409Z/results.json)    | [eval.json](.intermesh/evaluations/tavily-2026-10-04T151004081Z/eval.json)    |
| Parallel  | [Report](reports/evaluations/parallel-2026-10-12T181409Z/report.html)  | [Results](reports/evaluations/parallel-2026-10-12T181409Z/results.json)  | [eval.json](.intermesh/evaluations/parallel-2026-10-04T151004081Z/eval.json)  |
| Exa       | [Report](reports/evaluations/exa-2026-10-12T181409Z/report.html)       | [Results](reports/evaluations/exa-2026-10-12T181409Z/results.json)       | [eval.json](.intermesh/evaluations/exa-2026-10-04T151004081Z/eval.json)       |
| Linkup    | [Report](reports/evaluations/linkup-2026-10-12T181409Z/report.html)    | [Results](reports/evaluations/linkup-2026-10-12T181409Z/results.json)    | [eval.json](.intermesh/evaluations/linkup-2026-10-04T151004081Z/eval.json)    |
| Firecrawl | [Report](reports/evaluations/firecrawl-2026-10-12T181409Z/report.html) | [Results](reports/evaluations/firecrawl-2026-10-12T181409Z/results.json) | [eval.json](.intermesh/evaluations/firecrawl-2026-10-05T104800000Z/eval.json) |
| Keenable  | [Report](reports/evaluations/keenable-2026-10-12T181409Z/report.html)  | [Results](reports/evaluations/keenable-2026-10-12T181409Z/results.json)  | [eval.json](.intermesh/evaluations/keenable-2026-10-05T104800000Z/eval.json)  |
| TinyFish  | [Report](reports/evaluations/tinyfish-2026-10-12T181409Z/report.html)  | [Results](reports/evaluations/tinyfish-2026-10-12T181409Z/results.json)  | [eval.json](.intermesh/evaluations/tinyfish-2026-10-05T104800000Z/eval.json)  |
| Brave     | [Report](reports/evaluations/brave-2026-10-06T093106832Z/report.html)  | [Results](reports/evaluations/brave-2026-10-06T093106832Z/results.json)  | [eval.json](.intermesh/evaluations/brave-2026-10-05T104800000Z/eval.json)     |
| Octen     | [Report](reports/evaluations/octen-2026-10-06T072215170Z/report.html)  | [Results](reports/evaluations/octen-2026-10-06T072215170Z/results.json)  | [eval.json](.intermesh/evaluations/octen-2026-10-05T104800000Z/eval.json)     |
| Nimble    | [Report](reports/evaluations/nimble-2026-10-12T181409Z/report.html)    | [Results](reports/evaluations/nimble-2026-10-12T181409Z/results.json)    | [eval.json](.intermesh/evaluations/nimble-2026-10-05T104800000Z/eval.json)    |

How the comparison was assembled: [docs/publishing.md](docs/publishing.md#history-search-provider-comparison-consolidation).

### Social-provider comparison

[Interactive comparison](https://reports.malmhq.com/evaluations/comparisons/social-research-suite-2026-10-07/results.html) ·
[JSON](reports/comparisons/social-research-suite-2026-10-07/results.json)

204 trials: 17 workflows, four providers, three agent clients. Assessments
include agent self-reviews; independent quote and citation verification is
pending. Notes: [append](docs/evaluations/social-research-suite-append-2026-10-07.md) ·
[execution incidents](docs/evaluations/social-research-suite-run-incidents.md).

| Provider       | Report                                                                                | Results                                                                                 |
| -------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| ScrapeCreators | [Report](reports/evaluations/scrapecreators-social-2026-10-06T210248368Z/report.html) | [Results](reports/evaluations/scrapecreators-social-2026-10-06T210248368Z/results.json) |
| SociaVault     | [Report](reports/evaluations/sociavault-social-2026-10-06T221842475Z/report.html)     | [Results](reports/evaluations/sociavault-social-2026-10-06T221842475Z/results.json)     |
| Social Fetch   | [Report](reports/evaluations/socialfetch-social-2026-10-06T221842467Z/report.html)    | [Results](reports/evaluations/socialfetch-social-2026-10-06T221842467Z/results.json)    |
| SocialCrawl    | [Report](reports/evaluations/socialcrawl-social-2026-10-06T221842467Z/report.html)    | [Results](reports/evaluations/socialcrawl-social-2026-10-06T221842467Z/results.json)    |

How the social reports were consolidated: [docs/publishing.md](docs/publishing.md#history-social-provider-comparison-consolidation).

### Other products

| Product       | Interface | Run date   | Report                                                                                                                                                          |
| ------------- | --------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BankMCP       | MCP       | 2026-09-30 | [Report](reports/evaluations/bankmcp-2026-09-30T073819133Z/report.html) · [Results](reports/evaluations/bankmcp-2026-09-30T073819133Z/results.json)             |
| GitHits       | CLI       | 2026-09-24 | [Report](reports/evaluations/githits-2026-09-24T164115349Z/report.html) · [Results](reports/evaluations/githits-2026-09-24T164115349Z/results.json)             |
| GitHits       | MCP       | 2026-09-24 | [Report](reports/evaluations/githits-2026-09-24T215125218Z/report.html) · [Results](reports/evaluations/githits-2026-09-24T215125218Z/results.json)             |
| Intermesh     | CLI       | 2026-10-05 | [Report](reports/evaluations/intermesh-2026-10-05T225531352Z/report.html) · [Results](reports/evaluations/intermesh-2026-10-05T225531352Z/results.json)         |
| Invoice Ninja | MCP       | 2026-10-22 | [Report](reports/evaluations/invoice-ninja-2026-10-22T104249429Z/report.html) · [Results](reports/evaluations/invoice-ninja-2026-10-22T104249429Z/results.json) |
| Metabase      | MCP       | 2026-09-26 | [Report](reports/evaluations/metabase-2026-09-26T164619891Z/report.html) · [Results](reports/evaluations/metabase-2026-09-26T164619891Z/results.json)           |
| Railway       | CLI       | 2026-10-03 | [Report](reports/evaluations/railway-2026-10-03T110816900Z/report.html) · [Results](reports/evaluations/railway-2026-10-03T110816900Z/results.json)             |
| Railway       | MCP       | 2026-10-03 | [Report](reports/evaluations/railway-2026-10-03T113006286Z/report.html) · [Results](reports/evaluations/railway-2026-10-03T113006286Z/results.json)             |
| Sure          | MCP       | 2026-10-06 | [Report](reports/evaluations/sure-2026-10-06T111439444Z/report.html) · [Results](reports/evaluations/sure-2026-10-06T111439444Z/results.json)                   |
| Twenty        | MCP       | 2026-09-25 | [Report](reports/evaluations/twenty-2026-09-25T202025672Z/report.html) · [Results](reports/evaluations/twenty-2026-09-25T202025672Z/results.json)               |
| Unleash       | MCP       | 2026-09-29 | [Report](reports/evaluations/unleash-2026-09-29T130615831Z/report.html) · [Results](reports/evaluations/unleash-2026-09-29T130615831Z/results.json)             |
| Zoho Invoice  | MCP       | 2026-10-22 | [Report](reports/evaluations/zoho-invoice-2026-10-22T105437684Z/report.html) · [Results](reports/evaluations/zoho-invoice-2026-10-22T105437684Z/results.json)   |

Earlier runs for the same products remain in [`reports/evaluations/`](reports/evaluations/)
and are listed in [`catalog.json`](reports/evaluations/catalog.json).

## Quick start

Requires Node.js 22+ and pnpm 11.21.0.

```sh
pnpm install --frozen-lockfile
pnpm check          # lint, format, typecheck, tests, report validation
pnpm eval:validate  # validate every eval.json with the pinned Intermesh CLI
```

Run an evaluation (on an authorized machine, with credentials outside Git):

```sh
pnpm exec inter --project-dir . eval setup <evaluation-name> --check-only
pnpm exec inter --project-dir . eval setup <evaluation-name>
pnpm exec inter --project-dir . eval run <evaluation-name>
pnpm exec inter --project-dir . eval results <evaluation-name> --run <run-id> --export reports/evaluations
```

CI validates every `eval.json` without credentials but never prepares or runs
an evaluation; execution is always manual. The full authoring, review, and
export workflow is in
[CONTRIBUTING.md](CONTRIBUTING.md#contribute-an-executable-case).

## Repository layout

```text
.intermesh/evaluations/   Authored evaluations (eval.json, inputs, setup notes)
reports/evaluations/      Published Intermesh bundles and catalog.json
reports/comparisons/      Derived cross-run comparisons
src/                      Report bundle and catalog schemas/validation
scripts/                  validate, catalog, and publish entry points
test/                     node:test suites
docs/                     Maintainer docs and assets
```

## Contributing

[Request an evaluation](https://github.com/themalmicompany/agent-experience-evals/issues/new?template=evaluation.yml)
without running anything, or contribute an executable case following
[CONTRIBUTING.md](CONTRIBUTING.md). Agents working in this repository follow
[AGENTS.md](AGENTS.md). Never include credentials, customer data, or raw model
traces in issues, pull requests, or result files.

- Questions and problem reports: [SUPPORT.md](SUPPORT.md)
- Security and leaked data: [SECURITY.md](SECURITY.md)
- Conduct: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- Publishing and the report mirror (maintainers): [docs/publishing.md](docs/publishing.md)

## License

Licensed under the [Apache License 2.0](LICENSE). Copyright 2026 Malm Wealth Oy.

Third-party material vendored as evaluation inputs, such as vendor-published
Skills under `.intermesh/evaluations/*/inputs/`, keeps its original license;
see the `LICENSE` file shipped beside it. Product names and trademarks belong
to their respective owners.
