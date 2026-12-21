# Contributing

Thanks for contributing public evaluations to `agent-experience-evals`.

## Adding or updating an evaluation

1. Place your evaluation at `evaluations/<product>/<suite>/eval.json` (lowercase slugs, no timestamps).
2. Pin every `source` to an exact package version, full Git commit SHA, or SHA-256 download.
3. Reuse the official `company.product.id` and `company.product.name` across all suites for a product.
4. Never commit secrets, `.env` files, credentials, or raw traces.
5. Start with read-only scenarios; mutation scenarios require an isolated disposable environment and documented cleanup.

## Validation

Run before opening a pull request:

```sh
pnpm install
pnpm check
```

To auto-format all `eval.json` files:

```sh
pnpm format
```
