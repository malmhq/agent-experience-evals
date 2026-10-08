# Social research: ten-scenario append

Checkout: `/Users/ducngo/Desktop/chill_project/agent-experience-evals-main`, branch `codex/social-research-local`.

## Scope

Preserve the original seven scenarios and all 84 retained outcomes. Add ten identical briefs to each provider, in the same order. Each addition uses the saved Codex/Luna subscription, Claude/Haiku subscription and OpenCode/DeepSeek API settings; one repetition. Thirty additions per provider, 120 total; 204 retained trials after completion. Saved run concurrency is 3 for each provider. Four provider processes run in parallel, up to 12 scheduled trials; shared Codex login acquisition remains serialized by the runner.

New cutoff: 2026-10-06 23:59:59 UTC. SpaceX starts June 1; other additions start September 1. The originals keep their existing windows. Each task has four research checkpoints, a 40-call ceiling, three required artifacts and six self-review checks. Exact excerpts, identities, dates, deduplication and unsupported coverage must remain explicit. The video workflow does not pretend transcripts prove visual quality. Jev's open-source comparison target is the System One LLM adapter, not open Jev weights.

## Runner exception

Use the existing locally rebuilt `inter` at `/Users/ducngo/.nvm/versions/node/v22.23.2/bin/inter`, version 0.4.5, source Intermesh revision `3868ee83caca86cdb3f8cf59249d8c4da65b4640` plus existing local subscription/readiness/Harbor changes. This is the same local exception as the prior runs, not reproducible from registry version 0.4.5. The repository registry CLI rejects existing subscription `auth` fields. No runner files were changed for this append.

Saved images retain Claude 2.1.284, Codex 0.159.0 and OpenCode 1.18.33. Existing candidate sources/endpoints remain unchanged. Append imports only selected new definitions and inputs; original definitions, candidate and agent settings remain saved. The CLI rejects `--concurrency` on append; the saved settings already supply 3.

## Preview and launch

The launcher reads only each eval-local ignored `.env`, passes values privately into its child process and starts four independent saved-run appends. Default mode is dry-run. Logs are private under `/tmp/social-append-2026-10-07`, overridable with `SOCIAL_APPEND_LOG_DIR`. No paid work begins without `--execute`.

```sh
rtk node scripts/append-social-scenarios.mjs
# After run authorization:
rtk node scripts/append-social-scenarios.mjs --execute
```

Never run the full configuration as a fresh job: that would repeat the original seven. Do not invoke the execution launcher twice; it appends another repetition rather than replacing trials.

## Comparison and verification

The existing comparison preserves its 84 outcome rows, original run IDs and billing data. Ten additional task cards and planned-workflow metadata are labelled Not run; their filters are disabled until evidence exists. After completion, export each updated native public bundle byte-for-byte, retain its run/trial identities, and rebuild comparison rows from those exports. Do not use old 21-trial billing allocation for the 51-trial expanded runs: collect before/after usage and retained-trial call costs separately. The existing offline reviewer now recognizes the new cutoff while retaining original windows. Its quote/date checks still require manual claim-support and checkpoint-coverage review.

## Readiness checks

See validation results below. Presence of credentials and a dry-run do not prove remaining subscription quota, current service health or sufficient credits for every task. Earlier successful trials establish the unchanged execution path; new-topic coverage and independently verified anchor passages remain untested. The last browser balance check showed Social Fetch 918 and SocialCrawl 1,890 credits; this is not a guaranteed spending cap for 30 new trials each.

## Individual append previews

```sh
rtk inter --project-dir . --json --dry-run eval run scrapecreators-social-research-2026-10-05T133928000Z --run eval-2026-10-06T210248368-0eec4e32 --append --scenario micron-ai-cycle --scenario nebius-growth-financing --scenario spacex-investor-access --scenario marvell-ai-growth --scenario cerebras-nvidia-challenger --scenario jobs-layoffs-financial-stress --scenario alexandr-wang-meta --scenario video-motion-model-comparison --scenario saas-native-vs-own-agents --scenario jev-system-one-decisions
rtk inter --project-dir . --json --dry-run eval run socialcrawl-social-research-2026-10-05T133928000Z --run eval-2026-10-06T221842467-d8176689 --append --scenario micron-ai-cycle --scenario nebius-growth-financing --scenario spacex-investor-access --scenario marvell-ai-growth --scenario cerebras-nvidia-challenger --scenario jobs-layoffs-financial-stress --scenario alexandr-wang-meta --scenario video-motion-model-comparison --scenario saas-native-vs-own-agents --scenario jev-system-one-decisions
rtk inter --project-dir . --json --dry-run eval run socialfetch-social-research-2026-10-05T133928000Z --run eval-2026-10-06T221842467-89c1dbc1 --append --scenario micron-ai-cycle --scenario nebius-growth-financing --scenario spacex-investor-access --scenario marvell-ai-growth --scenario cerebras-nvidia-challenger --scenario jobs-layoffs-financial-stress --scenario alexandr-wang-meta --scenario video-motion-model-comparison --scenario saas-native-vs-own-agents --scenario jev-system-one-decisions
rtk inter --project-dir . --json --dry-run eval run sociavault-social-research-2026-10-05T133928000Z --run eval-2026-10-06T221842475-ff143333 --append --scenario micron-ai-cycle --scenario nebius-growth-financing --scenario spacex-investor-access --scenario marvell-ai-growth --scenario cerebras-nvidia-challenger --scenario jobs-layoffs-financial-stress --scenario alexandr-wang-meta --scenario video-motion-model-comparison --scenario saas-native-vs-own-agents --scenario jev-system-one-decisions
```

## Validation record

- Local CLI check-only: all four configurations valid, 17 scenarios each, required credential names available.
- Parallel saved-run append dry-runs with eval-local environment: all four passed, 30 additional attempts each, no missing credentials. Original saved runs remain completed with seven scenarios; no append has executed.
- Preparation: live MCP connection/tool discovery passed for all four; setup was run sequentially after simultaneous managed-Skill installation reported a shared installation lock. This discovery check does not prove every new research route.
- Preservation: original seven definitions, settings and all 84 comparison rows are unchanged. Forty new brief copies match across providers; embedded comparison JSON matches its sidecar. Inline JavaScript syntax passed.
- Changed launcher lint, TypeScript and all 13 repository tests passed.
- Repo-wide gates are not green: lint rejects the pre-existing ignored `.local/api-costs/extract-mcp-calls.cjs`; eval validation references missing `playwright-2026-10-03T125818390Z/eval.json`; native report validation finds existing trace/manifest identity mismatches in the four unchanged social bundles. Registry CLI independently rejects subscription auth fields. These issues were recorded, not repaired by rewriting evidence or switching authentication.
- Live model quotas and provider credit sufficiency for the 120 additions were not independently tested. Successful prior trials establish the unchanged execution path; new-topic source coverage and manual factual verification remain open.
