# Agent Experience Evals operating guide

## Core boundary

- `.intermesh/evaluations/<name>/eval.json` is the sole authored evaluation
  contract. Do not introduce a parallel evaluation schema.
- `@malmhq/intermesh-cli` is pinned in `package.json`; use that registry
  package as the validation and execution source of truth.
- `published/v1/` contains a structural, allowlisted projection of completed
  Intermesh results. It is presentation data, never evaluation input.
- Raw Intermesh runs, credentials, customer data, model transcripts, and tool
  output stay outside Git.

## Development rules

- Use Node.js 22+ and pnpm 11.21.0.
- Validate authored configurations with the pinned Intermesh CLI before merging.
- Pin every candidate to an exact package version or full Git commit SHA.
- Start new evaluations with read-only scenarios. Mutation scenarios require an
  isolated disposable environment, per-trial reset, and documented cleanup.
- Use only a current-generation fast/small model for evaluation agents. Prefer
  Luna; comparable fast models such as Haiku, Sonnet, or DeepSeek Flash are
  acceptable when supported by the selected agent.
- Preserve historical results. Corrections publish a new run projection rather
  than altering prior evidence.
- Use structural parsing and allowlists for publication. Do not use regex as a
  substitute for secret or privacy redaction.

## Required checks

```sh
pnpm check
pnpm eval:validate
```

## Scope discipline

Keep changes focused. Do not edit another evaluation's scenarios, result data,
or published manifests unless the task explicitly requires it.
