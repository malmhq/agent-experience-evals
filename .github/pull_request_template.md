## What changed

Describe the evaluation, publication, or tooling change. Link the request
issue and source run ID when publishing results.

## Safety boundary

State whether the scenarios are read-only or mutating. For mutations, describe
the disposable environment, per-trial reset, and cleanup.

## Checklist

- [ ] No credentials, customer data, raw transcripts, or raw tool output are included.
- [ ] Candidates are pinned to an exact version or full commit SHA.
- [ ] Published bundles are unmodified native exports; prior results are untouched.
- [ ] `reports/evaluations/catalog.json` was regenerated if reports changed.
- [ ] `pnpm check` passes.
- [ ] `pnpm eval:validate` passes.

## Verification

List the commands run and their results.
