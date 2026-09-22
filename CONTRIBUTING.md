# Contributing to Agent Experience Evals

Contributions are welcome through issues and pull requests.

## Before you start

- Check existing discussions and issues.
- Discuss significant evaluation methodology changes before implementation.
- Never include credentials, customer data, raw model output, or unreviewed
  evidence in an issue or pull request.

## Development

Install Node.js 22 or newer and pnpm 11.21.0.

```sh
pnpm install --frozen-lockfile
pnpm check
INTERMESH_CLI=/absolute/path/to/inter pnpm eval:validate
```

The validation command invokes the pinned Intermesh CLI. Intermesh owns the
`eval.json` contract; this repository does not reimplement it.

The GitHub Actions quality workflow needs an `INTERMESH_READ_TOKEN` repository
secret with read-only Contents access to `themalmicompany/intermesh`. Do not use
that credential for evaluation execution or result publication.

## Adding an evaluation

1. Create `.intermesh/evaluations/<name>/eval.json`.
2. Pin the candidate identity and provide realistic, bounded scenarios.
3. Use read-only access by default. Any mutating scenario must use a disposable
   test environment with reset and cleanup steps.
4. Run the evaluation manually on an authorized machine.
5. Publish only the reviewed result projection with `pnpm publish-result`.

## Pull requests

Describe the evaluation change, its safety boundary, and the exact verification
commands run. Keep changes small and make all required checks pass.

By submitting a contribution, you agree that it may be distributed under the
repository's [Apache License 2.0](LICENSE).
