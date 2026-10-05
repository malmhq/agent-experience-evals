# Agent Experience Evals operating guide

## Core boundary

- `.intermesh/evaluations/<product>-<UTC timestamp>/eval.json` is the sole authored evaluation
  contract. Do not introduce a parallel evaluation schema.
- `@malmhq/intermesh-cli` is pinned in `package.json`; use that registry
  package as the validation and execution source of truth.
- `reports/evaluations/<product>-<UTC timestamp>/` contains a reviewed
  Intermesh public bundle: `results.json`, `report.html`, and the declared
  `traces/<trial-id>.json` files. Copy native exports byte-for-byte. They are
  evidence, never evaluation input.
- Raw Intermesh evidence, credentials, workspace state, and private per-trial
  artifacts stay outside Git. Only CLI-generated public trace files belong here.

## Development rules

- Use Node.js 22+ and pnpm 11.21.0.
- Validate authored configurations with the pinned Intermesh CLI before merging.
- Pin every candidate to an exact package version or full Git commit SHA.
- Start new evaluations with read-only scenarios. Mutation scenarios require an
  isolated disposable environment, per-trial reset, and documented cleanup.
- Use only a current-generation fast/small model for evaluation agents. Prefer
  Luna; comparable fast models such as Haiku, Sonnet, or DeepSeek Flash are
  acceptable when supported by the selected agent.
- Preserve historical results. Corrections publish a new original report pair
  rather than altering prior evidence.
- The approved October 2026 format backfill is a one-off exception: retain the
  existing folders, run IDs, attempts, assessments, scores, and original HTML
  bytes; add identity, recorded scenario context, and available native traces.
  The mandatory task-metrics follow-up may add recorded task-only measurements
  and migrate results to 0.2.0; unrecorded measurements remain null. Preserve
  trace 0.1.0 bytes and never infer metrics from run duration or provider prices.
  Missing native traces stay unavailable. Do not add a legacy CLI mode or a
  permanent migration script.

## Required checks

```sh
pnpm check
pnpm eval:validate
```

## Scope discipline

Keep changes focused. Do not edit another evaluation's scenarios, result data,
or published manifests unless the task explicitly requires it.
