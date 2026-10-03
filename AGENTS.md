# Agent Experience Evals operating guide

## Core boundary

- `.intermesh/evaluations/<name>/eval.json` is the sole authored evaluation
  contract. Do not introduce a parallel evaluation schema.
- `@malmhq/intermesh-cli` is pinned in `package.json`; use that registry
  package as the validation and execution source of truth.
- `reports/evaluations/<evaluation>-<run-timestamp>/` contains the original
  `results.json` and `results.html` emitted by a reviewed completed Intermesh
  run. Copy both byte-for-byte; never transform, summarize, redact, or
  regenerate either artifact. They are evidence, never evaluation input.
- Raw Intermesh traces, credentials, workspace state, and per-trial artifacts
  stay outside Git.
- New public bundles use `reports/evaluations/<run-id>/results.json`, the
  manifest's generated HTML filename, and its referenced `traces/*.json`.
  These are CLI-generated redacted projections, not private trajectories.
  Export them byte-for-byte through Intermesh; never remap them in this repo.
  Keep earlier historical report pairs unchanged.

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

## Required checks

```sh
pnpm check
pnpm eval:validate
```

## Scope discipline

Keep changes focused. Do not edit another evaluation's scenarios, result data,
or published manifests unless the task explicitly requires it.
