# Contributing to Agent Experience Evals

Contributions are welcome through issues and pull requests.

## Before you start

- Check existing discussions and issues.
- Discuss significant evaluation methodology changes before implementation.
- Never include credentials or private workspace artifacts in an issue or pull
  request. The only completed-run artifacts committed to this repository are
  the reviewed public `results.json`, `report.html`, and declared CLI-generated
  `traces/<trial-id>.json` files. Raw trajectories and diagnostic logs stay private.

## Development

Install Node.js 22 or newer and pnpm 11.21.0.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm eval:validate
```

The validation command invokes the exact registry-published Intermesh CLI
pinned in `package.json`. Intermesh owns the `eval.json` contract; this
repository does not reimplement it.

## Adding an evaluation

1. Create `.intermesh/evaluations/<product>-<UTC timestamp>/eval.json`.
2. Pin the candidate identity and provide realistic, bounded scenarios.
3. Use read-only access by default. Any mutating scenario must use a disposable
   test environment with reset and cleanup steps.
4. Run the evaluation manually on an authorized machine.
5. Export the completed run's public bundle with the pinned CLI into
   `reports/evaluations/<product>-<UTC timestamp>/`. Commit `results.json`,
   `report.html`, and only the trace files declared in the manifest. Do not
   modify native exports or copy private evidence directories.

## Pull requests

Describe the evaluation change, its safety boundary, and the exact verification
commands run. Keep changes small and make all required checks pass.

By submitting a contribution, you agree that it may be distributed under the
repository's [Apache License 2.0](LICENSE).
