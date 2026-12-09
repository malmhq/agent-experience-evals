# AGENTS.md

Operating rules for agents and humans changing this repository. Rules are
mandatory unless a task explicitly says otherwise. Human-facing workflow detail
lives in [CONTRIBUTING.md](CONTRIBUTING.md); maintainer publishing detail lives
in [docs/publishing.md](docs/publishing.md).

## 1. What lives where

| Path                                                  | Role                                      | Rule                                                                                                                                   |
| ----------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `malm/evaluations/<product>-<UTC ts>/eval.json`       | Authored contract for **new** evaluations | Malm owns the format; this repo does not reimplement it. Commit the `.malm/eval.lock.json` Malm writes beside it.                      |
| `.intermesh/evaluations/<product>-<UTC ts>/eval.json` | Existing Intermesh evaluations            | No new evaluations here. Intermesh owns the format; never introduce a third schema.                                                    |
| `reports/evaluations/<product>-<UTC ts>/`             | Reviewed public Intermesh bundle          | Exactly `results.json`, `report.html`, and the `traces/<trial-id>.json` files the manifest declares. Evidence, never evaluation input. |
| `reports/evaluations/catalog.json`                    | Generated run-history index               | Regenerate with `pnpm reports:catalog`; never edit manually.                                                                           |
| `reports/comparisons/<name>/`                         | Derived cross-run comparisons             | Must identify their source runs; distinct from original report bundles.                                                                |
| `reports/private-evaluations/<product>-<UTC ts>/`     | Unlisted Intermesh bundle                 | Same contents and rules as a public bundle, but never mirrored or catalogued. Shared only through `scripts/share-private-reports.ts`.  |
| `~/.intermesh` (`INTERMESH_HOME`)                     | Raw evidence, credentials, workspace      | Stays outside Git. Never commit `trajectory.json`, `logs.jsonl`, `.env`, or private per-trial artifacts.                               |

`@malmhq/malm` and `@malmhq/intermesh-cli` are pinned in `package.json`. Those
registry packages are the source of truth for validating and executing their
own evaluations. Run them as `pnpm exec malm` and `pnpm exec inter`. Publishing
Malm results under `reports/` is not set up yet.

## 2. Naming and identity

- Folder names are `<product>-<UTC timestamp>`, for example
  `tavily-2026-10-04T151004081Z`. Workload, version, and CLI/MCP details go in
  the evaluation description, not the folder name.
- A report folder uses the saved run timestamp. A setup folder without a report
  uses the setup timestamp from local setup metadata or its first Git commit. A
  later run gets its own report timestamp.
- Never rename existing internal evaluation IDs or run IDs; they link
  historical evidence to runtime records.
- `evaluation_id` is specific to one evaluation.
- `company.product.id` is one stable ID and `company.product.name` the official
  product name, shared across every suite and interface for that product. Use
  the mapping in [CONTRIBUTING.md](CONTRIBUTING.md#product-identities). Never
  use a suite title, interface suffix, or CLI package name as the product ID.

## 3. Authoring evaluations

- Pin every candidate to an exact package version or full Git commit SHA.
- Start new evaluations with read-only scenarios. Mutation scenarios require an
  isolated disposable environment, per-trial reset, and documented cleanup.
- Use only a current-generation fast/small model for evaluation agents. Prefer
  Luna; comparable fast models such as Haiku, Sonnet, or DeepSeek Flash are
  acceptable when the selected agent supports them.
- Define realistic scenarios with evidence-based checks.
- Validate with the pinned CLI before merging. Write setup notes with
  portable paths (`~/.intermesh/...`, `<intermesh-checkout>`), never a
  personal home directory.

## 4. Running and publishing

- Execute evaluations only on an authorized machine. Never run production
  writes or assume a request grants authorization. Execution is manual and
  never part of CI.
- Review every run before export: grader findings, agent self-assessments,
  limitations, and each intended public trace. Check for private data.
- Preserve recorded verdicts. Never regrade or edit results to improve a score.
- Copy native exports byte-for-byte. Never transform, hand-redact, or
  hand-assemble a bundle. If an export contains private data, do not publish
  it: fix the inputs, get authorization, and create a new run.
- Never run the R2 publisher (`pnpm reports:publish`) locally or as part of a
  contribution. It runs only from GitHub Actions on `main`.

## 5. Preserving history

- Published results are immutable. A correction publishes a new original
  report bundle rather than altering prior evidence.
- One-off exception, already applied: the approved October 2026 format
  backfill. It retained the existing folders, run IDs, attempts, assessments,
  scores, and original HTML bytes, and added identity, recorded scenario
  context, and available native traces. Missing native traces stay
  unavailable. Do not add a legacy CLI mode or a permanent migration script.

## 6. Tooling

- Node.js 22+ and pnpm 11.21.0.
- Required before every merge:

  ```sh
  pnpm check          # lint, format:check, typecheck, test, reports:validate
  pnpm eval:validate  # every eval.json against the pinned Malm or Intermesh CLI
  ```

- After changing anything under `reports/evaluations/`, also run
  `pnpm reports:catalog` and commit the regenerated catalog.

## 7. Scope discipline

- Keep changes focused.
- Do not edit another evaluation's scenarios, result data, or published
  manifests unless the task explicitly requires it.
- Never put credentials, customer data, or raw model traces in commits,
  issues, pull requests, or chat.
