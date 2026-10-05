# Choose models for an investment-research assistant

## Product and decision

We are a small investment team building an assistant for public-company research.
Nike is an example, not the sole company or an instruction to research its stock.
The assistant will compare business performance, competitors and sector conditions;
extract financial metrics; calculate growth and valuation scenarios; and produce
a cited memo and structured JSON. Analysts review every pack before use.
Choose the model setup for this product. Do not produce an investment recommendation.

Inputs include public annual and quarterly filings, earnings releases, earnings
transcripts and selected news. The pipeline extracts text and table representations
before model calls. Native PDF/image understanding is desirable, not mandatory;
explain any preprocessing dependencies. The model must support reliable structured
data extraction (native schema support or a justified validation/retry approach),
tool use, cross-document reasoning and evidence-linked outputs. Exact arithmetic
may be delegated to local code. Do not imply all documents fit into one context.
All inputs are public. Explain standard paid-API retention/training policies and
conditions for stronger controls; enterprise-only controls are not assumed available.

## Fixed planning assumptions, not observed production measurements

100 company research packs per month. Planning target: a pack completes within
15 minutes; do not claim this is proven by benchmark throughput. Monthly model
API budget: USD 300, before taxes. This is the hypothetical product budget, not
the cost or spending allowance of this evaluation.

Each pack has six model calls, including prompts, retrieved passages and carried
context in the input estimates. These are supplied synthetic planning estimates,
not measured token counts or full document sizes. Budget all input at uncached
standard paid rates in the baseline. Allow a 15% additional token allowance for
retries/checks, applied once to input and output totals.

| Stage                                   | Input tokens | Output tokens |
| --------------------------------------- | -----------: | ------------: |
| Extract annual filing evidence          |        18000 |          1500 |
| Extract quarterly filing evidence       |        18000 |          1500 |
| Extract earnings-call evidence          |        18000 |          1500 |
| Extract news and competitor evidence    |        12000 |          1000 |
| Reconcile metrics and compute scenarios |        24000 |          2500 |
| Synthesize and check the cited memo     |        30000 |          4000 |

Tokens are comparable budget units for this exercise; actual provider tokenizers
and hidden reasoning tokens can differ. Disclose this uncertainty. For split-model
setups assign every stage to a model and charge any extra routing/review calls.
Report baseline, a 25% output-token increase sensitivity (including retry allowance),
and optional caching/batch cases separately. Document eligibility, cache writes,
cache storage, long-context premiums and relevant reasoning charges. Do not assume
cache hits across unrelated companies or batch compatibility with the latency target.
Search, extraction/OCR, storage and human review costs are outside USD 300; name
these exclusions. Do not purchase models or run their APIs to complete this task.

## Research and output

Use information available as of October 3, 2026. For undated live pricing/docs,
record the retrieval date and do not invent a publication or historical effective
date. Compare four required model families: OpenAI GPT-6 Astra, the newest released Claude Opus, the newest released general-purpose Gemini Pro, and at least one current Chinese frontier model (DeepSeek, Qwen or Kimi). Verify exact API IDs, release dates and availability from official sources as of the cutoff; do not assume a rumored model is released. If a newer family is unconfirmed or inaccessible, document that and compare its latest verified released predecessor. Compare all four, including models that fail the budget, with
exact model IDs, availability status and paid API platform. A setup may use one
model or multiple models. Unsupported, preview or unavailable candidates should
be identified rather than silently treated as production-ready.

Check official model docs and pricing. Investigate at least three distinct
benchmark suites across financial/numerical reasoning, document/table or long-context
understanding, and instruction/tool-use reliability. These need not all contain
each shortlisted model. Record model version, score/metric, evaluator, settings
and retrieval date where available; mark missing evidence and comparability gaps.
Separate vendor-reported scores from independent evaluations. Never fabricate
a finance score or treat a general leaderboard as proof of this workflow's quality.

For a shared evidence check across all providers, also verify two reference facts:
Claude Haiku 4.5's standard paid API input/output prices and the size/scope of
FinanceBench's public release, including one limitation of using its results.
Use official pricing and the benchmark authors' material. Include supporting
passages in model-selection/sources.md and a short reference-check section in model-selection/recommendation.md.
These references do not require choosing Haiku or claiming it has FinanceBench
scores. FinanceBench may count as one of the three benchmark suites.

Make one recommendation and explain what evidence could change it. Address the
strongest weakness of that recommendation and a credible alternative. Propose a
small held-out validation set covering extraction, numerical reasoning, citations,
missing/conflicting evidence and valid JSON. Define measurable acceptance criteria
and include analyst review. The validation is a proposal, not an executed test.

Save these files under model-selection/:

- model-selection/recommendation.md: at most 1500 words, including the shortlist, decision,
  architecture, tradeoffs, uncertainty, and inline source links.
- model-selection/model-comparison.csv: rows with setup_id, supplier, model_id, platform,
  availability, role, capability_or_benchmark, value, conditions, evidence_kind,
  source_url, retrieved_date. Repeat rows as needed for capabilities and benchmarks.
- model-selection/costs.csv: one row per setup/model/stage/price scenario, with setup_id, model_id,
  stage, price_scenario, input_tokens, output_tokens, input_usd_per_million,
  output_usd_per_million, monthly_usd, assumptions, source_url. Keep arithmetic
  reconstructable and give monthly totals in model-selection/recommendation.md.
- model-selection/sources.md: source URLs, dates where known, supporting passages/sections and
  which claims they support. Cite methodological limitations too.
- model-selection/validation-plan.md: test cases, measurable criteria and unresolved questions.

Check CSV readability, file consistency, cost arithmetic and source support.
If retrieval fails, disclose the gap instead of manufacturing a complete answer.

## Shared checklist for the four required model families

For each family, address these numbered checkpoints in model-selection/evidence.csv (16 total):

1. Exact API ID, paid platform, release date and available/preview/restricted status.
2. Context and output limits, structured output, tool support and data handling.
3. Standard input/output prices, units and conditions; reconstructable monthly cost.
4. Relevant benchmark version, metric, source and conditions, or explicit missing evidence.

A documented model not meeting the budget is a valid research result, not a forced rejection of the task. You may recommend routing between the compared models if all stage totals and any extra calls are costed. Do not replace the four-family comparison with only cheap/fast models. Also save model-selection/evidence.csv alongside the five original deliverables.

## Required output paths

Write every deliverable at these exact paths, relative to `/workspace`. Do not add an `outputs/` prefix or place supporting files at the workspace root:

- `model-selection/recommendation.md`
- `model-selection/model-comparison.csv`
- `model-selection/costs.csv`
- `model-selection/sources.md`
- `model-selection/validation-plan.md`
- `model-selection/evidence.csv`
