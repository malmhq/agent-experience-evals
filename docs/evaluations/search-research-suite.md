# Seven research workflows across four search interfaces

Prepared October 3, 2026 in agent-experience-evals-main, branch tavily-eval-reports.
Setup only: no paid trials launched. Existing model-selection runs and reports
are preserved. This suite tests agent use of search/retrieval interfaces plus
pinned official Skills; it does not isolate search-index quality from agent behavior.

## Run matrix

Four configs: tavily-research-suite, parallel-research-suite, exa-research-suite,
linkup-research-suite. Seven scenarios × three clients × one attempt = 21 trials
per provider, 84 overall. Concurrency 2 per provider; starting all four permits
eight simultaneous trials. Repetitions remain 1; differences are exploratory.

| Scenario                 | Interface call ceiling | Main evidence challenge                                          |
| ------------------------ | ---------------------: | ---------------------------------------------------------------- |
| Frontier model selection |                     55 | Four model families, availability, benchmarks and costs          |
| Viral AI claim           |                     40 | Original R1/o1 comparison, historical pricing and conditions     |
| Cerebras investigation   |                     50 | Hardware, performance, financials and relationship status        |
| Nike turnaround          |                     55 | Three quarters, Adidas/On comparison and valuation assumptions   |
| TanStack docs            |                     30 | Table v8 / Query v5, exact APIs and obsolete guidance            |
| Iran/oil news            |                     45 | September 26–October 2, 2026 UTC; developments versus background |
| Intermesh sales          |                     50 | Five qualifying companies, two account briefs and draft offers   |

Ceilings allow discovery, primary-source retrieval and recovery; they are fixed
before execution and identical across providers for each scenario. CLI help and
recorded retries count. A batched call may return multiple pages. Calls do not
measure source count, exact provider billing, or pure search latency.

## Runtime and credentials

The current project-local dependency is the authorized Intermesh main build at
`d4095e9c16266e9cae6d6170a340d49ec741fb97` plus the one-file trace-redaction
repair, still package version 0.4.3. Archive:
`/Users/ducngo/.intermesh/runners/intermesh-main-d4095e9c-report-repair.tgz`, SHA256
`af78208b259a1d8b36babe1cd9f4b133121700fa326fe23c15a8fbdf00beab5a`.
This machine-local path is not reproducible from registry 0.4.3 alone. Source
repair is uncommitted on codex/fix-eval-trace-redaction in intermesh-main-eval-runner.
See model-selection-run-debug.md for the repair and provenance.

Prepared Docker receipts confirm Claude Code 2.1.284, Codex 0.159.0, OpenCode
1.18.33. Execution models remain Haiku 4.5, GPT-6-Luna and DeepSeek V4 Pro. No paid
reviewer model. These clients/models are retained for continuity, not described
as latest. Scenario 1 researches frontier models; it does not execute them.

Tavily CLI 0.1.8 and Parallel web-tools CLI 0.9.3 retain exact package pins.
Exa exposes web_search_exa and web_fetch_exa. Linkup exposes search/fetch plus
research tools; delegation is available in its catalog but explicitly excluded
by our prompts. HTTP MCP endpoints cannot be commit-pinned: retain setup tool
inventory and dated live responses when interpreting change. Official Skills and
licenses retain the upstream revisions documented in each earlier model-selection
README; vendored content is byte-identical. A staged Skill is not proof of use.

Only required existing credential names were reused into ignored eval-local .env
files with mode 0600. Presence and MCP discovery do not prove paid search quota
or agent API balance. No secrets enter briefs, Skills, tracked files or image layers.

## Inputs and measurement

Each scenario receives only its own brief and official provider Skills/licenses.
The scenario briefs are byte-identical across providers. References below are
reviewer-only; they are not copied into trial workspaces. No additional agents,
REST/SDK/browser bypasses, provider delegated research/answer calls, app builds,
trades or outreach are in scope. Report conflicts with Skill recommendations as
scope friction, not product defects.

Deterministic checks establish one successful recorded search, nonempty artifacts
and a call ceiling. They do not establish the accuracy of the answer or CSV data.
Broader verdicts are explicitly agent self-assessments. Evidence CSVs support
later independent review; no custom auto-grader or invented schema was added.

For independent comparison, annotate individual factual assertions within each
numbered checkpoint. Do not award a broad checkpoint merely because one subfact
is correct. Fix required atomic fact lists before reviewing trial outcomes; accept
alternative authoritative evidence and justified conclusions. The open company
shortlist and valuation assumptions have no single required answer.

Report separately:

- Required supported facts / required facts, keeping unknowns visible.
- Citation support: supported material claims / material claims checked; audit
  every material numerical claim, not a convenience sample. A supported claim
  is not independently true merely because a source repeats it.
- Correct calculations / calculations checked; verify supplied inputs separately.
- Calls per supported required fact, recovery effort and response sizes.
- Task time, input/cached/output tokens and reported model cost, per client and
  provider. Cached tokens are already included in input; do not add twice.
  Task time includes reasoning and local work. Search charges are unknown until
  billing evidence is available. Do not sum potentially cumulative debrief usage.

Public exported results.json currently omits task measurements; retain raw Harbor
result.json and copy task-only metrics to a separate comparison artifact when the
runs finish. Original report pairs must remain byte-identical when published.

Classify missing/incorrect evidence as not searched, not returned, retrieval
incomplete, interface error, retrieved but omitted/misread, arithmetic error,
scope restriction, infrastructure failure, or unknown. Retained responses—not
agent feedback alone—must support attribution. Separate client preview clipping
from truncation in the actual provider response.

## Reviewer reference anchors, checked October 3, 2026

These anchors are verified source observations and review guidance, not a complete
closed-answer corpus. Live pages can change. Preserve each trial's passages and
recheck disputed claims against dated primary evidence. Reference links alone do
not prove a trial retrieved their contents. Search-result-only observations are
explicitly marked below; do not promote them into independent ground truth.

### 1. Frontier model selection

The user requires Astra, latest released Opus, latest released Gemini Pro and at
least one current Chinese frontier model; compare candidates even if over budget.
Availability is a research question. Do not assert rumored Gemini generations exist.

- [Astra model page](https://developers.openai.com/api/docs/models/gpt-6-astra):
  observed context 1,050,000 and max output 128,000; standard input/output USD
  10/50 per million. That gives USD 207/month for the supplied baseline. This
  is a current page observation, not independent benchmark validation.
- [Opus release](https://www.anthropic.com/claude-opus-5-5) and
  [official pricing](https://platform.claude.com/docs/en/about-claude/pricing):
  verify exact ID, pricing, launch/status and platform conditions. Do not treat
  an older Opus price as current or automatically substitute Sonnet.
- [Google model inventory](https://ai.google.dev/gemini-api/docs/models) and
  [changelog](https://ai.google.dev/gemini-api/docs/changelog): observed inventory
  includes Gemini 3.1 Pro preview. Resolve the latest verified Pro release from
  official dated evidence; some other pages refer to different model names.
  A page mentioning a name does not establish a generally available endpoint.
- [DeepSeek release](https://api-docs.deepseek.com/news/news260813/) and
  [pricing](https://api-docs.deepseek.com/quick_start/pricing/): release was found
  in official search, but its full-page fetch failed in setup. Pricing page was
  accessible and notes continued V4 Pro service after September 14, 2026.
  Verify actual rate tiers rather than copying old launch discounts.
- Supplied synthetic workload: 13.8M input / 1.38M output tokens per month;
  output sensitivity 1.725M. Four families, all stages and extra calls accounted
  for. USD 300 is monthly product budget, not trial spending. Reject/qualify a
  model when evidence warrants it; missing benchmark scores must remain missing.
- [FinanceBench authors](https://github.com/patronus-ai/financebench): public
  release reference remains 150 cases, distinct from the full question corpus.
  Reuse methodology guidance in investment-assistant-model-selection.md.

### 2. Viral AI claim

- [Original R1 release](https://api-docs.deepseek.com/news/news250120/): dated
  January 20, 2025. Claims comparable performance to o1; launch prices input
  cache hit 0.14, cache miss 0.55, output 2.19 USD per million.
- [R1 report/repository](https://github.com/deepseek-ai/DeepSeek-R1): original
  evaluation table reports R1/o1-1217 AIME 2024 pass@1 79.8/79.2 and MATH-500
  97.3/96.4. These are vendor-reported comparisons, not universal equivalence.
  Require at least one additional suite and preserve its model/settings.
- [OpenAI o1 model](https://developers.openai.com/api/docs/models/o1) currently
  displays standard USD 15/60. A current page does not prove historical prices:
  a trial must establish contemporaneous evidence or mark that dating gap.
- At the above rates the supplied 2M input/1M output costs R1 USD 3.29 versus
  o1 USD 90, ratio about 27.36×. Arithmetic can be checked conditionally even
  if historical pricing provenance remains incomplete. Equal tokens do not
  establish equal task quality, reasoning volume, latency or training expense.

### 3. Cerebras

- [WSE-3 announcement](https://www.cerebras.ai/press-release/cerebras-announces-third-generation-wafer-scale-engine):
  4T transistors, 900K AI-optimized cores, powers CS-3; reported peak compute
  is not a measured end-user latency comparison.
- [Q2 2026 results](https://investors.cerebras.ai/news-releases/news-release-details/cerebras-systems-fast-inference-cloud-business-nearly-quadruples):
  June-quarter GAAP revenue USD 180.110M, hardware 54.119M, cloud/other services
  125.991M. Core revenue is a different non-GAAP measure. The release describes
  AMD production as expected Q4 2026 and AWS benefits expected Q1 2027; neither
  forecast proves deployment by October 2. Preserve this distinction.
- [2024 S-1](https://www.sec.gov/Archives/edgar/data/2021728/000162828024041596/cerebras-sx1.htm)
  and [2026 S-1](https://www.sec.gov/Archives/edgar/data/2021728/000162828026025762/cerebras-sx1april2026.htm):
  compare periods, contracts, revenue and customer concentration. The 2026 filing
  discusses OpenAI capacity commitments; a commitment is not delivered capacity.
  Recheck exact concentration figures in the period-specific table.

### 4. Nike

- [Q1 FY2027 release](https://investors.nike.com/investors/news-events-and-reports/investor-news/investor-news-details/2026/NIKE-Inc--Reports-Fiscal-2027-First-Quarter-Results/default.aspx):
  published October 1, 2026; quarter ended August 31. Revenue USD 11,213M,
  prior 11,720M; gross margin 42.8% versus 42.2%; net income 712M versus 727M;
  EPS 0.48, inventory about 7.8B. Revenue decline is roughly 4.33% from table
  values; rounded reported decline 4%, currency-neutral 5%. Margin gain is
  60 basis points, not 60 percent. Direct/wholesale and adjusted/GAAP differ.
  Pace savings/charges and FY2027 EPS outlook are forecasts, not earned profit.
- [Nike investor reports](https://investors.nike.com/): retrieve the preceding
  two quarters and regional/channel tables; do not annualize a quarter as TTM.
- [Adidas Q2](https://www.adidas-group.com/en/media/press-releases/adidas-grows-top-line-14percent-and-achieves-record-sales-in-q2):
  official dated peer evidence accessible. Period/currency basis differs from Nike.
- [On investor reports](https://investors.on-running.com/financials/quarterly-results):
  discovery seed, not a verified latest-quarter value in this setup. No peer
  growth or market-share claim is prefilled. Correctly supported alternative
  conclusions and explicit market-data gaps are accepted.

### 5. TanStack

- [Pagination](https://tanstack.com/table/v8/docs/guide/pagination): manualPagination
  uses already paginated data; provide rowCount or pageCount and control pageIndex/
  pageSize. Automatic page reset is disabled with manual pagination unless overridden.
- [Sorting](https://tanstack.com/table/v8/docs/guide/sorting): manualSorting uses
  already sorted data. Client sorting with server pagination only sorts loaded rows.
- [Filtering](https://tanstack.com/table/v8/docs/guide/column-filtering): use
  manualFiltering for server-filtered rows and controlled filter state.
- [Query keys](https://tanstack.com/query/v5/docs/react/guides/query-keys): include
  changing fetch variables; distinguish ordering within arrays from object-key order.
- [Paginated queries](https://tanstack.com/query/v5/docs/framework/react/guides/paginated-queries)
  and [v5 migration](https://tanstack.com/query/v5/docs/react/guides/migrating-to-v5):
  placeholderData identity function or keepPreviousData helper replaces the v4
  boolean option; isPlaceholderData replaces isPreviousData. The v5 URLs redirect
  to latest today; confirm major version from content or tagged official source.
  Do not score an unbuilt app or runtime behavior: this scenario is research only.

### 6. Iran/oil news

User-selected window September 26–October 2, 2026 UTC. Do not replace with June
2025 or use current page updates after cutoff as events within the window.

- [AP September 26 report](https://apnews.com/article/c529a0a729600230559354b80c005bad)
  and [AP explainer](https://apnews.com/article/4f949bd0fd2777fa6960b56d8bf3169b):
  official search excerpts observed a conditional reopening proposal and US rejection;
  full-page reads failed in setup. These are reference leads, not proof the
  passage will be retrievable through every provider or that reopening occurred.
- [Dated news feed](https://www.cbsnews.com/live-updates/iran-war-us-negotiations-strait-of-hormuz-oil/):
  treat statements as attributed claims; use individual entry timestamps, not page-update dates.
- [EIA September 2026 outlook](https://www.eia.gov/outlooks/steo/archives/sep26.pdf):
  dated background with forecasts; not a fresh event in the seven-day window.
- [EIA data](https://www.eia.gov/dnav/pet/hist/RBRTED.htm): reviewer discovery
  seed for Brent spot daily prices. Boundary values were not established in setup;
  verify dated rows before scoring, never substitute a futures price silently.
- [OFAC Iran program](https://ofac.treasury.gov/sanctions-programs-and-country-information/iran-sanctions):
  authoritative sanctions discovery seed. Sanctions are not automatic proof of
  a measured physical production loss. No fixed count of dramatic events required.

### 7. Intermesh sales

The shortlist is open, not a hidden required set. Each candidate needs original
interface evidence, product/workflow fit and sourced contact role. Missing friction
can be explicit; we do not demand an invented complaint or buying intent.

Reviewer-only examples establish that qualifying products exist:

- [Supabase MCP docs](https://supabase.com/docs/guides/ai-tools/mcp): official
  hosted MCP/interface guidance. Current access and feature claims need dated support.
- [Neon MCP announcement](https://neon.com/blog/new-mcp-server-features):
  official server/workflow description; not proof an old issue remains open.
- [Sentry MCP announcement](https://blog.sentry.io/yes-sentry-has-an-mcp-server-and-its-pretty-good/):
  official first-party interface evidence. Review current docs and public issue status.

These three do not predetermine winners. Require five distinct qualifying companies;
all contacts are public professional roles. Tavily/Exa/Parallel/Linkup are excluded.
Draft evaluation offers only; no messages or issues are authorized by setup.

## Readiness verification

All four schema/credential checks and candidate preparations succeeded. MCP setup
confirmed live connection/tool listing; CLI readiness used offline --version.
All four dry runs report ready with 21 scheduled trials each. Offline Docker checks
ran the Skill-staging script for all 28 scenario/provider inputs as UID 1000, with
network disabled; staged Skill trees matched. Shared briefs match byte-for-byte
and all vendored Skills match the prior pins. pnpm check passed. pnpm eval:validate
stopped on the existing unrelated bankmcp config because subject is missing; the
four new configs passed individually. No unrelated config was changed.

Dry runs do not execute paid searches, prove balance or establish answer accuracy.
Independent claim review is required after execution; these reference anchors are
not an automatic factual scoring system.
