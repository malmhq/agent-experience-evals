# AGENTS.md

Operating rules for agents and humans changing this repository.

## 1. Purpose and structure

This repository stores **example configurations and public Malm evaluations** only. It contains **no custom application code, no static `reports/` bundles, and no Intermesh configurations**.

| Path                                             | Role                                                        |
| ------------------------------------------------ | ----------------------------------------------------------- |
| `evaluations/<product>/<suite>/eval.json`        | Authored Malm v1 evaluation contract (`@malmhq/malm`)       |
| `evaluations/<product>/<suite>/.malm/eval.lock.json` | Lock file written by `malm eval setup` (commit when synced) |
| `evaluations/<product>/<suite>/inputs/`          | Optional scenario input files or setup scripts              |
| `evaluations/<product>/<suite>/README.md`        | Optional scope and setup notes                              |

`@malmhq/malm` is pinned in `package.json` and is the sole source of truth for validating, formatting, and running evaluations (`pnpm exec malm`).

## 2. Authoring evaluations

- Use `<product>/<suite>` folder names (lowercase slugs, no timestamps).
- Reuse the official `company.product.id` and `company.product.name` across all suites for a product.
- Pin every `source` to an exact package version, full Git commit SHA, or SHA-256 download.
- Never commit secrets, `.env` files, credentials, or raw traces.
- Start new evaluations with read-only scenarios; mutation scenarios require an isolated disposable environment and documented cleanup.

## 3. Validation

Required before every merge:

```sh
pnpm check   # validates every evaluations/**/eval.json with `malm format --check`
```

To format all evaluation configs in place:

```sh
pnpm format
```
