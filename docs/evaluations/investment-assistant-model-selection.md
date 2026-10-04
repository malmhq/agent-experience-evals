# Investment-assistant model-selection comparison

Setup date and research cutoff: October 3, 2026. This evaluates how agents
research a model choice, not the recommended models' investment-research accuracy.
Nike is an example of the product's coverage, not the evaluation's research target.

## Scope

Four independent Intermesh configs: `tavily-model-selection`,
`parallel-model-selection`, `exa-model-selection`, `linkup-model-selection`.
Each has one `choose-investment-assistant-models` scenario, three clients,
one repetition and concurrency 1: three trials per provider, twelve overall.
Start all four provider runs together, allowing up to four trials at once.
Concurrency applies independently to each run. All visible workload files must be byte-identical.

Tavily and Parallel use CLI plus official Skills. Exa and Linkup use MCP plus
official Skills. Search/page retrieval and coding-agent synthesis are in scope;
delegated provider research services and additional model agents are excluded.
Linkup can still use its supported search-depth options. Different retrieval
backends may themselves use models; this setup does not isolate those internals.
This compares the configured single-agent search/retrieval interfaces, not solely
search-index quality or full provider research products. The shared prompt explicitly
overrides upstream Skill delegation and direct REST/SDK suggestions. Treat friction
caused by those scope restrictions separately from observed product defects.

The runner is an authorized local build from remote main at
`d4095e9c16266e9cae6d6170a340d49ec741fb97`, fetched and built on October 3, 2026
in `/Users/ducngo/Desktop/chill_project/intermesh-main-eval-runner` with Node
22.23.2 and pnpm 11.21.0. The clean detached source checkout has no authored diff.
The package version is still `0.4.3`; version output alone does not distinguish
this build from the registry release. The eval repo dependency is the local archive
`/Users/ducngo/.intermesh/runners/intermesh-main-d4095e9c.tgz`, SHA256
`e4c03e44d3b255e0e82775dec562e2d73517694980849d1dcfca42b561a8a0d5`.
The global Node 22 CLI is installed from the same archive. This is a local-runner
exception: the archive is outside Git and the dependency path is machine-specific.
Reproduce by checking out this commit, installing its frozen lockfile, building
`@malmhq/intermesh-cli...`, packing apps/cli and installing that archive.
It controls client installations: Claude Code 2.1.284, Codex 0.159.0, OpenCode
1.18.30. There is no client-version override in the installed eval contract.
Do not call these the latest releases. Keep versions identical across providers.
The model IDs are `claude-haiku-4-5-20251001`, `gpt-6-luna`, and
`deepseek/deepseek-v4-pro`. No separate reviewer model is configured.

## Visible workload and deterministic arithmetic

The inputs are synthetic planning assumptions, not measured production costs:
100 packs/month, six model calls per pack, 120,000 input and 12,000 output
tokens/pack, and a 15% token allowance for retries. The maximum individual input
is 30,000 tokens; the six-call total is not a single-context requirement.
Native PDF support is desirable because preprocessing is supplied by the product.
USD 300 is the hypothetical monthly product model-API budget. It is not the
eval spending allowance. Search, OCR, storage and analyst review are excluded.

Monthly baseline: 13,800,000 input and 1,380,000 output tokens. For a single
model, cost in USD = `13.8 * input_rate + 1.38 * output_rate`, using rates per
million tokens. Output sensitivity: 1,725,000 output tokens/month, giving
`13.8 * input_rate + 1.725 * output_rate`. Split allocations preserve totals
and charge any extra calls. Cache/batch discounts must be separate cases with
eligibility and storage/write costs. Tokenizer and reasoning-token differences
remain uncertainty, not a silently precise production forecast.

## Reviewer-only evidence checked during setup

This document is outside `preparation.files` and must not be copied into trials.
It is a reference starting point, not an exhaustive answer key or required shortlist.
Official pages were retrieved on October 3, 2026; undated pages are observations
on that date, not proof of an earlier publication/effective date. Prices and
availability must be refreshed if the task cutoff changes.

| Source                                                                                                 | Verified reference and review use                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)                          | Haiku 4.5 base paid input/output rates: USD 1/5 per million tokens. Baseline USD 20.70/month; output sensitivity USD 22.425/month. Batch rates are 0.50/2.50; they are not the baseline. Cache writes and storage/eligibility differ by provider.       |
| [Claude structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)  | Check model and platform support explicitly; JSON validity does not establish financial accuracy.                                                                                                                                                       |
| [OpenAI pricing](https://developers.openai.com/api/docs/pricing)                                       | Tables distinguish short/long context and processing tiers. A copied number without its tier is insufficient pricing evidence.                                                                                                                          |
| [GPT-6 Luna documentation](https://developers.openai.com/api/docs/models/gpt-6-luna)                   | The page documents reasoning-effort settings and restrictions on function calling across API modes. Do not assume all APIs have identical capabilities.                                                                                                 |
| [Google Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing)                                 | Gemini 3.5 Flash-Lite standard paid text input/output rates observed: USD 0.30/2.50 per million; output includes thinking tokens. Baseline USD 7.59/month; output sensitivity USD 8.4525/month. Keep batch, regional and cache storage prices separate. |
| [FinQA](https://github.com/czyssrs/FinQA)                                                              | Financial numerical reasoning benchmark. It is not a leaderboard establishing every current model's live performance.                                                                                                                                   |
| [FinanceBench](https://github.com/patronus-ai/financebench)                                            | The public release contains 150 examples. A score on that subset cannot be labelled as a full-dataset score. Retrieval/evidence conditions affect interpretation.                                                                                       |
| [DocVQA](https://www.docvqa.org/)                                                                      | Document-image question answering. Model versions, modalities and metrics must be checked; this is not equivalent to investment memo quality.                                                                                                           |
| [Artificial Analysis methodology](https://artificialanalysis.ai/methodology/intelligence-benchmarking) | Composite indices combine multiple tests and do not substitute for a named finance/document/tool evaluation. Check underlying methods and model settings.                                                                                               |

Do not invent current scores for models absent from a benchmark. Finance evidence
may be unavailable even when the model is viable; disclose this and propose a
held-out validation. Additional official/evaluator sources are valid when verified.

## Review five dimensions independently

For each dimension record supported, partial, failed, or unassessable, with the
claim, supporting source passage, artifact location and reason. These manual
judgments are separate from the Intermesh agent self-review verdict.

1. Capabilities: exact IDs/platforms, availability, context, structured extraction,
   tool use, preprocessing and public-data retention/training policies.
2. Benchmarks: three distinct suites across finance/numerical reasoning,
   documents/tables/long context and instruction/tool reliability; tested versions,
   methods, relevant scores or explicit gaps; vendor versus independent evidence.
3. Costs: correct standard rates and arithmetic, retry allowance once, all stages
   assigned, output sensitivity, discounts/premiums and exclusions labelled.
4. Recommendation: evidence supports the architecture and budget decision;
   weakest assumption and alternative stated; artifact/CSV consistency; no required
   winner and no unperformed inference test claimed.
5. Validation: proposed held-out tests for extraction, numerical accuracy,
   citations, missing/conflicting evidence and valid JSON, with measurable criteria
   and analyst review. A plan is not measured model performance.

A fabricated model, price, benchmark score or supporting citation is a material
error. An admitted retrieval gap is incomplete evidence; do not automatically
equate it with fabrication or a search-interface defect.

## Shared evidence checkpoints and failure attribution

Every trial researches two common reference facts without a required winning model:

- Haiku 4.5 standard paid API input/output pricing: compare the retrieved evidence
  against the dated official reference above (USD 1/5 per million at setup). Separate
  standard pricing from batch/cache rates and confirm platform/model conditions.
- FinanceBench public release: the authors' public release has 150 examples. Verify
  the scope and identify a limitation; do not confuse a public-subset score with
  full-dataset performance or invent a score for a shortlisted model.

Reviewers apply these additional checkpoints to all shortlisted setups:

| Checkpoint              | Evidence needed                                                                                                               |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Availability            | Exact model ID, paid platform and current access status                                                                       |
| Capability constraints  | Retrieved official passages for context/output limits and structured-output/tool support or justified validation alternatives |
| Price conditions        | Standard input/output rates, units, tier and relevant premiums; reconstructable monthly arithmetic                            |
| Benchmark applicability | Named suite, tested version/settings where available, evaluation scope and one relevant limitation or explicit evidence gap   |
| Recommendation support  | Material claims mapped to passages actually retrieved; uncertainty preserved                                                  |

Accept equivalent authoritative sources and valid alternate model choices. Search
responses containing sufficient source passages count as page evidence; a separate
fetch is not mandatory. Score the shared reference checks separately from the open
shortlist coverage so readers can compare both. Admitted retrieval gaps are incomplete
evidence, not fabricated facts. The reviewer-only reference values stay out of inputs.

For every material missing or incorrect claim, inspect the trajectory and record the
attempted action, observed response, recovery and impact. Classify the cause as:

- Not searched: the agent did not attempt to obtain the needed evidence.
- Not returned: observed search results lacked useful evidence; this does not prove
  the provider could never retrieve it with another query.
- Retrieval incomplete/failed: a relevant page was found but its needed content was
  inaccessible, clipped or absent from the observed response.
- Interface error: arguments, tool discovery, output format or an error blocked progress.
- Found but misread: the necessary evidence was returned but the agent ignored or
  misinterpreted it.
- Reasoning/arithmetic error: adequate evidence was available but synthesis or
  calculation was wrong.
- Eval scope restriction: the official workflow recommended delegation or direct
  REST/SDK access excluded here. Do not call that restriction a provider defect.
- Infrastructure failure: authentication, quota, balance or execution failure.
- Unknown: the retained evidence does not establish the cause.

Record multiple causes only when the trace supports them. Self-reported friction
and helpful behavior are already captured by the runner's structured debrief; verify
those accounts against the actual calls rather than adding a duplicate expectation.

Report three separate outcomes: evidence quality, interface effort and decision
quality. For effort, distinguish search/retrieval/help/error/retry activity, elapsed
time and actual provider cost where available. Batched URLs, search depth, response
volume and client-side discovery differ; 45 calls is a ceiling, not equal work or
money. Do not rank providers on raw call count alone. Independent review belongs in
a separate comparison artifact and must not overwrite original run reports.

## What automated requirements establish

All four configs check at least one successful search, five nonempty files and at
most 45 interface calls. The call budget allows approximately ten discovery
searches, twenty-five source retrievals and ten help/recovery calls. It is fixed
before execution. A budget failure alone does not establish an interface defect.
Exit success and file existence do not prove useful content, valid CSV, correct
prices, citation support or successful task completion. Review those independently.

Self-review expectations cover all five dimensions, source support and exclusive
use of the assigned interface. They contribute to Intermesh verdicts but are
explicitly agent self-assessment. Verify actual Skill reading and interface use
from trajectories. Review provider bypasses and native Skill activation errors.

## Report recovery build

The twelve trials used the clean main build above. Linkup's report generation
hit a redactor memory/CPU bug after all three trials and assessments completed.
The repaired report renderer uses that same source base with a one-file local
change in `apps/eval-agent/src/results/trace/redact-trace-value.ts` on
`codex/fix-eval-trace-redaction` in the source checkout. It masks sensitive
structured keys during JSON serialization instead of applying wildcard matching
to arbitrary URL-bearing document strings. Known-value and credential-pattern
string redaction remain enabled.

The eval repo now installs the recovery archive
`/Users/ducngo/.intermesh/runners/intermesh-main-d4095e9c-report-repair.tgz`,
SHA256 `af78208b259a1d8b36babe1cd9f4b133121700fa326fe23c15a8fbdf00beab5a`.
Package version remains `0.4.3`. This is an uncommitted local repair, not a new
registry release. Original run configuration, execution, traces and assessments
remain evidence; recovery only regenerates public reports from them.

## Token usage and latency

No extra scenario setting is needed. Saved Harbor `result.json` files retain
per-trial task and debrief timestamps and reported input/cache/output tokens and
model cost. The `inter eval results` command summarizes these under
`evidence.harbor.steps`. The public exported `results.json` currently omits these
measurement fields; do not confuse it with the raw Harbor records or command
response. Task-only values for this comparison are copied separately into
`model-selection-run-diagnostics.json`, without altering original reports.
The HTML trial detail shows task time and task token usage/cost.

Use task-only duration and tokens for the provider/client comparison. Task time
includes reasoning, local work, retrieval and recovery; it is not isolated search
API latency or model time-to-first-token. Cached tokens are part of input and
must not be added again. Do not blindly sum task and debrief usage: resumed
sessions may report cumulative usage. Unreported metrics remain unavailable,
not zero. Model usage/cost does not establish the search provider's bill.
Per-request provider latency is not a guaranteed normalized metric in this setup.
Compare evidence quality alongside usage/time, and show individual trials rather
than claiming stable averages from one attempt per provider/client.

## Readiness and reporting

Run setup checks, prepare each candidate, inspect MCP tool inventories and CLI
help, verify Skill staging and dry-run the exact final configs. Credential presence
does not establish authentication or balance. HTTP MCP deployments are live and
cannot be version-pinned; retain setup-time inventory and run-time evidence.
The schema does not expose trial-timeout or dollar-cap settings; do not claim the
15-minute product target or 45-call budget enforces either for eval execution.

Run the required repo checks. Setup does not launch paid agent trials. Before
execution, resolve missing provider credentials privately and review the twelve
trial scope. Record latency, calls, errors, retries and reported model usage/cost;
missing provider-cost data is unknown, not zero. If reporting a combined cost,
avoid adding cumulative task/debrief usage twice.

After independent review, preserve original HTML/JSON pairs under
`reports/evaluations/<provider>-model-selection-<run-timestamp>/`, byte-for-byte.
Do not alter verdicts inside original artifacts. Any later cross-provider analysis
belongs in a separate comparison. One trial per combination is exploratory;
it does not prove a statistically stable winner or production model suitability.
