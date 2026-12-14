![Agents are users too. Open evaluations of the CLIs and MCP servers they use.](docs/assets/banner.png)

<p align="center">
  <a href="https://github.com/themalmicompany/agent-experience-evals/actions/workflows/quality.yml"><img alt="Quality checks" src="https://img.shields.io/github/actions/workflow/status/themalmicompany/agent-experience-evals/quality.yml?branch=main&style=flat-square&label=checks&labelColor=2D2D2D&logo=githubactions&logoColor=white"></a>
  <a href="LICENSE"><img alt="License Apache 2.0" src="https://img.shields.io/badge/license-Apache%202.0-B74747?style=flat-square&labelColor=2D2D2D"></a>
  <img alt="Runtime Node 22 or newer" src="https://img.shields.io/badge/runtime-Node%20%E2%89%A522-3E8B61?style=flat-square&labelColor=2D2D2D&logo=nodedotjs&logoColor=white">
  <a href="https://www.npmjs.com/package/@malmhq/intermesh-cli"><img alt="Intermesh CLI 0.4.6" src="https://img.shields.io/badge/intermesh--cli-0.4.6-9453B8?style=flat-square&labelColor=2D2D2D&logo=npm&logoColor=white"></a>
</p>

<p align="center">
  <a href="#evaluated-products">Evaluated products</a> /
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

## Evaluated products

27 products evaluated through their **MCP servers** and **CLIs** with real coding
agents (Codex, Claude Code, OpenCode) on realistic tasks. Each product name
links to its official site, and each version links to the exact package or
commit tested. Every row links the latest published report, its
machine-readable results, and the `eval.json` used to run it, so each result
can be inspected and reproduced.

Jump to:

- [Web search and research](#web-search-and-research)
- [Social media data](#social-media-data)
- [Developer tools and cloud](#developer-tools-and-cloud)
- [Business apps: CRM, analytics, invoicing](#business-apps-crm-analytics-invoicing)
- [Banking and personal finance](#banking-and-personal-finance)

**Interface** describes how the agent reached the product: _CLI_ is a
command-line tool, _MCP (stdio)_ is a pinned MCP server package run on the
agent's machine, _MCP (hosted)_ is the vendor's public MCP endpoint as live on
the run date, and _MCP (local HTTP)_ is an MCP endpoint served on the
evaluation machine (see its setup). **Tasks** counts distinct scenarios;
**Trials** counts all attempts across agents and repeats.

### Web search and research

**Comparison:** [interactive search-provider comparison](reports/comparisons/search-research-suite-2026-10-04/results.html)
([JSON](reports/comparisons/search-research-suite-2026-10-04/results.json)). Seven research
workflows, ten providers, three clients, 210 trials; eight providers refreshed on
October 12 ([notes](docs/evaluations/search-refresh-2026-10-12/README.md)).

| Product                                           | Interface    | Version tested                                                                                                 | Tasks | Trials | Latest run | Report                                                                 | Results                                                               | Setup                                                                         |
| ------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------- | ----- | ------ | ---------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [**Brave Search**](https://brave.com/search/api/) | MCP (stdio)  | [`@brave/brave-search-mcp-server@2.1.4`](https://www.npmjs.com/package/@brave/brave-search-mcp-server/v/2.1.4) | 7     | 21     | 2026-10-06 | [Report](reports/evaluations/brave-2026-10-06T093106832Z/report.html)  | [JSON](reports/evaluations/brave-2026-10-06T093106832Z/results.json)  | [eval.json](.intermesh/evaluations/brave-2026-10-05T104800000Z/eval.json)     |
| [**Exa**](https://exa.ai)                         | MCP (hosted) | Vendor endpoint                                                                                                | 7     | 21     | 2026-10-12 | [Report](reports/evaluations/exa-2026-10-12T181409Z/report.html)       | [JSON](reports/evaluations/exa-2026-10-12T181409Z/results.json)       | [eval.json](.intermesh/evaluations/exa-2026-10-04T151004081Z/eval.json)       |
| [**Firecrawl**](https://www.firecrawl.dev)        | CLI          | [`firecrawl-cli@1.25.3`](https://www.npmjs.com/package/firecrawl-cli/v/1.25.3)                                 | 7     | 21     | 2026-10-12 | [Report](reports/evaluations/firecrawl-2026-10-12T181409Z/report.html) | [JSON](reports/evaluations/firecrawl-2026-10-12T181409Z/results.json) | [eval.json](.intermesh/evaluations/firecrawl-2026-10-05T104800000Z/eval.json) |
| [**Keenable**](https://keenable.ai)               | MCP (hosted) | Vendor endpoint                                                                                                | 7     | 21     | 2026-10-12 | [Report](reports/evaluations/keenable-2026-10-12T181409Z/report.html)  | [JSON](reports/evaluations/keenable-2026-10-12T181409Z/results.json)  | [eval.json](.intermesh/evaluations/keenable-2026-10-05T104800000Z/eval.json)  |
| [**Linkup**](https://www.linkup.so)               | MCP (hosted) | Vendor endpoint                                                                                                | 7     | 21     | 2026-10-12 | [Report](reports/evaluations/linkup-2026-10-12T181409Z/report.html)    | [JSON](reports/evaluations/linkup-2026-10-12T181409Z/results.json)    | [eval.json](.intermesh/evaluations/linkup-2026-10-04T151004081Z/eval.json)    |
| [**Nimble**](https://www.nimbleway.com)           | MCP (hosted) | Vendor endpoint                                                                                                | 7     | 21     | 2026-10-12 | [Report](reports/evaluations/nimble-2026-10-12T181409Z/report.html)    | [JSON](reports/evaluations/nimble-2026-10-12T181409Z/results.json)    | [eval.json](.intermesh/evaluations/nimble-2026-10-05T104800000Z/eval.json)    |
| [**Octen**](https://octen.ai)                     | MCP (stdio)  | [`octen-mcp@0.6.0`](https://www.npmjs.com/package/octen-mcp/v/0.6.0)                                           | 7     | 21     | 2026-10-06 | [Report](reports/evaluations/octen-2026-10-06T072215170Z/report.html)  | [JSON](reports/evaluations/octen-2026-10-06T072215170Z/results.json)  | [eval.json](.intermesh/evaluations/octen-2026-10-05T104800000Z/eval.json)     |
| [**Parallel**](https://parallel.ai)               | CLI          | [`parallel-web-tools@0.9.3`](https://pypi.org/project/parallel-web-tools/0.9.3/)                               | 7     | 21     | 2026-10-12 | [Report](reports/evaluations/parallel-2026-10-12T181409Z/report.html)  | [JSON](reports/evaluations/parallel-2026-10-12T181409Z/results.json)  | [eval.json](.intermesh/evaluations/parallel-2026-10-04T151004081Z/eval.json)  |
| [**Tavily**](https://tavily.com)                  | CLI          | [`tavily-cli@0.1.8`](https://pypi.org/project/tavily-cli/0.1.8/)                                               | 7     | 21     | 2026-10-12 | [Report](reports/evaluations/tavily-2026-10-12T181409Z/report.html)    | [JSON](reports/evaluations/tavily-2026-10-12T181409Z/results.json)    | [eval.json](.intermesh/evaluations/tavily-2026-10-04T151004081Z/eval.json)    |
| [**TinyFish**](https://www.tinyfish.ai)           | MCP (hosted) | Vendor endpoint                                                                                                | 7     | 21     | 2026-10-12 | [Report](reports/evaluations/tinyfish-2026-10-12T181409Z/report.html)  | [JSON](reports/evaluations/tinyfish-2026-10-12T181409Z/results.json)  | [eval.json](.intermesh/evaluations/tinyfish-2026-10-05T104800000Z/eval.json)  |

### Social media data

**Comparison:** [interactive social-provider comparison](https://reports.malmhq.com/evaluations/comparisons/social-research-suite-2026-10-07/results.html)
([JSON](reports/comparisons/social-research-suite-2026-10-07/results.json)). 17 workflows,
four providers, three clients, 204 trials. Assessments include agent
self-reviews; independent quote and citation verification is pending. See the
[append notes](docs/evaluations/social-research-suite-append-2026-10-07.md) and
[execution incidents](docs/evaluations/social-research-suite-run-incidents.md).

| Product                                          | Interface    | Version tested                                                                 | Tasks | Trials | Latest run | Report                                                                                | Results                                                                              | Setup                                                                                              |
| ------------------------------------------------ | ------------ | ------------------------------------------------------------------------------ | ----- | ------ | ---------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| [**ScrapeCreators**](https://scrapecreators.com) | MCP (hosted) | Vendor endpoint                                                                | 17    | 51     | 2026-10-06 | [Report](reports/evaluations/scrapecreators-social-2026-10-06T210248368Z/report.html) | [JSON](reports/evaluations/scrapecreators-social-2026-10-06T210248368Z/results.json) | [eval.json](.intermesh/evaluations/scrapecreators-social-research-2026-10-05T133928000Z/eval.json) |
| [**Social Fetch**](https://socialfetch.dev)      | MCP (hosted) | Vendor endpoint                                                                | 17    | 51     | 2026-10-06 | [Report](reports/evaluations/socialfetch-social-2026-10-06T221842467Z/report.html)    | [JSON](reports/evaluations/socialfetch-social-2026-10-06T221842467Z/results.json)    | [eval.json](.intermesh/evaluations/socialfetch-social-research-2026-10-05T133928000Z/eval.json)    |
| [**SocialCrawl**](https://socialcrawl.dev)       | MCP (hosted) | Vendor endpoint                                                                | 17    | 51     | 2026-10-06 | [Report](reports/evaluations/socialcrawl-social-2026-10-06T221842467Z/report.html)    | [JSON](reports/evaluations/socialcrawl-social-2026-10-06T221842467Z/results.json)    | [eval.json](.intermesh/evaluations/socialcrawl-social-research-2026-10-05T133928000Z/eval.json)    |
| [**SociaVault**](https://sociavault.com)         | MCP (stdio)  | [`sociavault-mcp@2.0.0`](https://www.npmjs.com/package/sociavault-mcp/v/2.0.0) | 17    | 51     | 2026-10-06 | [Report](reports/evaluations/sociavault-social-2026-10-06T221842475Z/report.html)     | [JSON](reports/evaluations/sociavault-social-2026-10-06T221842475Z/results.json)     | [eval.json](.intermesh/evaluations/sociavault-social-research-2026-10-05T133928000Z/eval.json)     |

### Developer tools and cloud

| Product                                                              | Interface            | Version tested                                                                               | Tasks | Trials | Latest run | Report                                                                    | Results                                                                  | Setup                                                                         |
| -------------------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------- | ----- | ------ | ---------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| [**GitHits**](https://githits.com)                                   | CLI                  | [`githits@0.22.0`](https://www.npmjs.com/package/githits/v/0.22.0)                           | 25    | 150    | 2026-09-24 | [Report](reports/evaluations/githits-2026-09-24T164115349Z/report.html)   | [JSON](reports/evaluations/githits-2026-09-24T164115349Z/results.json)   | [eval.json](.intermesh/evaluations/githits-2026-09-24T164115349Z/eval.json)   |
| [**GitHits**](https://githits.com)                                   | MCP (hosted)         | Vendor endpoint                                                                              | 25    | 150    | 2026-09-24 | [Report](reports/evaluations/githits-2026-09-24T215125218Z/report.html)   | [JSON](reports/evaluations/githits-2026-09-24T215125218Z/results.json)   | [eval.json](.intermesh/evaluations/githits-2026-09-24T215125218Z/eval.json)   |
| [**Intermesh**](https://www.npmjs.com/package/@malmhq/intermesh-cli) | CLI                  | [`@malmhq/intermesh-cli@0.4.5`](https://www.npmjs.com/package/@malmhq/intermesh-cli/v/0.4.5) | 3     | 9      | 2026-10-05 | [Report](reports/evaluations/intermesh-2026-10-05T225531352Z/report.html) | [JSON](reports/evaluations/intermesh-2026-10-05T225531352Z/results.json) | [eval.json](.intermesh/evaluations/intermesh-2026-10-05T222926000Z/eval.json) |
| [**Railway**](https://railway.com)                                   | CLI                  | [`@railway/cli@5.62.1`](https://www.npmjs.com/package/@railway/cli/v/5.62.1)                 | 15    | 45     | 2026-10-03 | [Report](reports/evaluations/railway-2026-10-03T110816900Z/report.html)   | [JSON](reports/evaluations/railway-2026-10-03T110816900Z/results.json)   | [eval.json](.intermesh/evaluations/railway-2026-10-03T110816900Z/eval.json)   |
| [**Railway**](https://railway.com)                                   | MCP (stdio)          | [`@railway/cli@5.62.1`](https://www.npmjs.com/package/@railway/cli/v/5.62.1)                 | 15    | 45     | 2026-10-03 | [Report](reports/evaluations/railway-2026-10-03T113006286Z/report.html)   | [JSON](reports/evaluations/railway-2026-10-03T113006286Z/results.json)   | [eval.json](.intermesh/evaluations/railway-2026-10-03T113006286Z/eval.json)   |
| [**Unleash**](https://www.getunleash.io)                             | MCP (stdio)          | [`@unleash/mcp@0.4.1`](https://www.npmjs.com/package/@unleash/mcp/v/0.4.1)                   | 7     | 21     | 2026-09-29 | [Report](reports/evaluations/unleash-2026-09-29T130615831Z/report.html)   | [JSON](reports/evaluations/unleash-2026-09-29T130615831Z/results.json)   | [eval.json](.intermesh/evaluations/unleash-2026-09-29T130615831Z/eval.json)   |
| [**Netlify**](https://www.netlify.com)                               | CLI + official Skill | [`netlify-cli@27.14.0`](https://www.npmjs.com/package/netlify-cli/v/27.14.0)                 | 3     | 18     | 2026-10-22 | [Report](reports/evaluations/netlify-2026-10-22T113407881Z/report.html)   | [JSON](reports/evaluations/netlify-2026-10-22T113407881Z/results.json)   | [eval.json](.intermesh/evaluations/netlify-2026-10-21T145826000Z/eval.json)   |
| [**Vercel**](https://vercel.com)                                     | CLI + official Skill | [`vercel@65.0.0`](https://www.npmjs.com/package/vercel/v/65.0.0)                             | 3     | 18     | 2026-10-22 | [Report](reports/evaluations/vercel-2026-10-22T114157290Z/report.html)    | [JSON](reports/evaluations/vercel-2026-10-22T114157290Z/results.json)    | [eval.json](.intermesh/evaluations/vercel-2026-10-21T145826000Z/eval.json)    |

Netlify and Vercel each combine Claude Code / Haiku and Codex / Luna. Their
configs also retain three planned write workflows, which remain unrun.

### Business apps: CRM, analytics, invoicing

**Analytics comparison:** [matched Lightdash/Metabase findings](.intermesh/evaluations/metabase-2026-10-21T145541Z/README.md#independent-verification). Seven read-only workflows, a shared synthetic sales fixture, 84 subscription trials. Native grades and independent answer checks are reported separately.

| Product                                           | Interface        | Version tested                                                                                                | Tasks | Trials | Latest run | Report                                                                        | Results                                                                      | Setup                                                                             |
| ------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------- | ----- | ------ | ---------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [**Invoice Ninja**](https://invoiceninja.com)     | MCP (local HTTP) | Local endpoint                                                                                                | 8     | 16     | 2026-10-22 | [Report](reports/evaluations/invoice-ninja-2026-10-22T104249429Z/report.html) | [JSON](reports/evaluations/invoice-ninja-2026-10-22T104249429Z/results.json) | [eval.json](.intermesh/evaluations/invoice-ninja-2026-10-21T200000000Z/eval.json) |
| [**Lightdash**](https://www.lightdash.com)        | MCP (hosted)     | [Cloud v3.21.4](https://github.com/lightdash/lightdash/releases/tag/3.21.4), observed                         | 7     | 42     | 2026-10-22 | [Report](reports/evaluations/lightdash-2026-10-22T100429021Z/report.html)     | [JSON](reports/evaluations/lightdash-2026-10-22T100429021Z/results.json)     | [eval.json](.intermesh/evaluations/lightdash-2026-10-21T145541Z/eval.json)        |
| [**Metabase**](https://www.metabase.com)          | MCP (local HTTP) | [v0.64.1](https://github.com/metabase/metabase/releases/tag/v0.64.1), digest-pinned                           | 7     | 42     | 2026-10-22 | [Report](reports/evaluations/metabase-2026-10-22T094110290Z/report.html)      | [JSON](reports/evaluations/metabase-2026-10-22T094110290Z/results.json)      | [eval.json](.intermesh/evaluations/metabase-2026-10-21T145541Z/eval.json)         |
| [**Twenty**](https://twenty.com)                  | MCP (local HTTP) | [`twentyhq/twenty@9a54a0a`](https://github.com/twentyhq/twenty/tree/9a54a0ab209b51e8ae96ddc601540200f772b7e4) | 6     | 54     | 2026-09-25 | [Report](reports/evaluations/twenty-2026-09-25T202025672Z/report.html)        | [JSON](reports/evaluations/twenty-2026-09-25T202025672Z/results.json)        | [eval.json](.intermesh/evaluations/twenty-2026-09-25T202025672Z/eval.json)        |
| [**Zoho Invoice**](https://www.zoho.com/invoice/) | MCP (local HTTP) | Local endpoint                                                                                                | 8     | 16     | 2026-10-22 | [Report](reports/evaluations/zoho-invoice-2026-10-22T105437684Z/report.html)  | [JSON](reports/evaluations/zoho-invoice-2026-10-22T105437684Z/results.json)  | [eval.json](.intermesh/evaluations/zoho-invoice-2026-10-21T200000000Z/eval.json)  |

### Banking and personal finance

| Product                                        | Interface        | Version tested                                                                                                      | Tasks | Trials | Latest run | Report                                                                  | Results                                                                | Setup                                                                       |
| ---------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------- | ----- | ------ | ---------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| [**BankMCP**](https://bankmcp.dk)              | MCP (stdio)      | [`noskillish/bankmcp@f28fac6`](https://github.com/noskillish/bankmcp/tree/f28fac6effb32f16d63b8764f08740efb93976c9) | 10    | 30     | 2026-09-30 | [Report](reports/evaluations/bankmcp-2026-09-30T073819133Z/report.html) | [JSON](reports/evaluations/bankmcp-2026-09-30T073819133Z/results.json) | [eval.json](.intermesh/evaluations/bankmcp-2026-09-30T073819133Z/eval.json) |
| [**Sure**](https://github.com/we-promise/sure) | MCP (local HTTP) | [`we-promise/sure@3832d6c`](https://github.com/we-promise/sure/tree/3832d6c42c7cf0c9258466d14584f07356e225ca)       | 9     | 36     | 2026-10-06 | [Report](reports/evaluations/sure-2026-10-06T111439444Z/report.html)    | [JSON](reports/evaluations/sure-2026-10-06T111439444Z/results.json)    | [eval.json](.intermesh/evaluations/sure-2026-10-05T154418000Z/eval.json)    |

<details>
<summary>Earlier runs</summary>

Kept as historical evidence; the tables above link each product's latest run.
All runs are indexed in [`catalog.json`](reports/evaluations/catalog.json).

- Exa, MCP (hosted), 2026-10-04: [report](reports/evaluations/exa-2026-10-04T151004081Z/report.html), [JSON](reports/evaluations/exa-2026-10-04T151004081Z/results.json)
- Firecrawl, CLI, 2026-10-05: [report](reports/evaluations/firecrawl-2026-10-05T122734869Z/report.html), [JSON](reports/evaluations/firecrawl-2026-10-05T122734869Z/results.json)
- Keenable, MCP (hosted), 2026-10-05: [report](reports/evaluations/keenable-2026-10-05T122731794Z/report.html), [JSON](reports/evaluations/keenable-2026-10-05T122731794Z/results.json)
- Linkup, MCP (hosted), 2026-10-04: [report](reports/evaluations/linkup-2026-10-04T151004081Z/report.html), [JSON](reports/evaluations/linkup-2026-10-04T151004081Z/results.json)
- Metabase, MCP (local HTTP), 2026-09-26: [report](reports/evaluations/metabase-2026-09-26T142452337Z/report.html), [JSON](reports/evaluations/metabase-2026-09-26T142452337Z/results.json)
- Metabase, MCP (local HTTP), 2026-09-26: [report](reports/evaluations/metabase-2026-09-26T164619891Z/report.html), [JSON](reports/evaluations/metabase-2026-09-26T164619891Z/results.json) (earlier Sample Database suite)
- Nimble, MCP (hosted), 2026-10-06: [report](reports/evaluations/nimble-2026-10-06T072156548Z/report.html), [JSON](reports/evaluations/nimble-2026-10-06T072156548Z/results.json)
- Parallel, CLI, 2026-10-04: [report](reports/evaluations/parallel-2026-10-04T151004081Z/report.html), [JSON](reports/evaluations/parallel-2026-10-04T151004081Z/results.json)
- Tavily, CLI, 2026-09-29: [report](reports/evaluations/tavily-2026-09-29T125046335Z/report.html), [JSON](reports/evaluations/tavily-2026-09-29T125046335Z/results.json)
- Tavily, CLI, 2026-09-29: [report](reports/evaluations/tavily-2026-09-29T133959819Z/report.html), [JSON](reports/evaluations/tavily-2026-09-29T133959819Z/results.json)
- Tavily, CLI, 2026-10-04: [report](reports/evaluations/tavily-2026-10-04T151004081Z/report.html), [JSON](reports/evaluations/tavily-2026-10-04T151004081Z/results.json)
- TinyFish, MCP (hosted), 2026-10-05: [report](reports/evaluations/tinyfish-2026-10-05T122731796Z/report.html), [JSON](reports/evaluations/tinyfish-2026-10-05T122731796Z/results.json)
- Twenty, MCP (local HTTP), 2026-09-25: [report](reports/evaluations/twenty-2026-09-25T160039212Z/report.html), [JSON](reports/evaluations/twenty-2026-09-25T160039212Z/results.json)

</details>

Setups for Cloudflare, GitHub CLI and You.com are in
[`.intermesh/evaluations/`](.intermesh/evaluations/); their reports are not
published yet. Want another product evaluated?
[Request it](https://github.com/themalmicompany/agent-experience-evals/issues/new?template=evaluation.yml).

## Quick start

Requires Node.js 22+ and pnpm 11.21.0.

```sh
pnpm install --frozen-lockfile
pnpm check          # lint, format, typecheck, tests, report validation
pnpm eval:validate  # validate every eval.json with the pinned Malm or Intermesh CLI
```

Run a new Malm evaluation (on an authorized machine, with credentials outside
Git). Pass every file the evaluation uses with `--input`, relative to
`eval.json`:

```sh
pnpm exec malm eval setup --config malm/evaluations/<evaluation-name>/eval.json --input <file>
pnpm exec malm eval execute --evaluation <evaluation-id> --dry-run
pnpm exec malm eval execute --evaluation <evaluation-id>
```

Existing Intermesh evaluations under `.intermesh/evaluations/` keep their own
workflow:

```sh
pnpm exec inter --project-dir . eval setup <evaluation-name> --check-only
pnpm exec inter --project-dir . eval setup <evaluation-name>
pnpm exec inter --project-dir . eval run <evaluation-name>
pnpm exec inter --project-dir . eval results <evaluation-name> --run <run-id> --export reports/evaluations
```

CI validates every `eval.json` without credentials but never prepares or runs
an evaluation; execution is always manual. The full authoring, review, and
export workflow is in
[CONTRIBUTING.md](CONTRIBUTING.md#contribute-a-new-evaluation-malm).

## Repository layout

```text
malm/evaluations/         New Malm evaluations (eval.json, inputs, setup notes)
.intermesh/evaluations/   Existing Intermesh evaluations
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

## Easypeasy accounting v2

[Native report](reports/evaluations/easypeasy-2026-10-23T111200877Z/report.html) · [Results JSON](reports/evaluations/easypeasy-2026-10-23T111200877Z/results.json) · [Evaluation](.intermesh/evaluations/easypeasy-2026-10-23T110000Z/eval.json).

Eight read-only accounting workflows across Haiku and Luna, one task attempt per client: 12 native passes, 3 failures and 1 unassessable outcome. Native grading includes agent self-assessment and is not an independent factual-correctness score. All 16 public traces are included; 14 are size-limited.
