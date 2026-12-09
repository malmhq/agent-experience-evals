# Contributing to Agent Experience Evals

Contributions are welcome through issues and pull requests. By participating
you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). The binding repository
rules are in [AGENTS.md](AGENTS.md); this guide walks through them.

> [!IMPORTANT]
> Never include credentials, private endpoints, customer data, or raw model
> traces in an issue, pull request, or result file. The only completed-run
> artifacts committed here are reviewed public `results.json`, `report.html`,
> and declared CLI-generated `traces/<trial-id>.json` files.

## Ways to contribute

| You want to…                              | Do this                                                                                                                          |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Suggest a product to evaluate             | Open the [evaluation request form](https://github.com/themalmicompany/agent-experience-evals/issues/new?template=evaluation.yml) |
| Flag a wrong or outdated published result | Open a [result problem report](https://github.com/themalmicompany/agent-experience-evals/issues/new?template=result-problem.yml) |
| Contribute a runnable evaluation          | Follow [Contribute a new evaluation](#contribute-a-new-evaluation-malm)                                                          |
| Improve tooling, validation, or docs      | Open a pull request; discuss significant methodology changes in an issue first                                                   |

### Requesting an evaluation

No CLI installation or completed run is needed. Provide the official product
name and public interface URL, CLI/MCP selection, version or commit if known, a
realistic task, an observable expected outcome, and allowed/prohibited actions.
Maintainers review the proposal before anything runs.

## Development setup

Install Node.js 22 or newer and pnpm 11.21.0.

```sh
pnpm install --frozen-lockfile
pnpm check          # lint, format:check, typecheck, test, reports:validate
pnpm eval:validate  # every eval.json against the pinned Intermesh and Malm CLIs
```

`pnpm format` fixes formatting. `eval:validate` invokes the exact
registry-published CLIs pinned in `package.json`: Intermesh for the existing
evaluations under `.intermesh/evaluations/`, and Malm for new evaluations under
`malm/evaluations/`. Each CLI owns its own `eval.json` contract.

## Product identities

Use this reviewed mapping from [identity correction PR #19](https://github.com/themalmicompany/agent-experience-evals/pull/19).
Older configs can contain suite names or interface-specific IDs; do not copy
those values. Keep each `evaluation_id` separate from this mapping. For a new
product, use its official name and a stable product ID, not a suite title or
CLI package name.

| Product ID   | Product name | Company ID   | Company name |
| ------------ | ------------ | ------------ | ------------ |
| `bankmcp`    | BankMCP      | `bankmcp`    | BankMCP      |
| `cloudflare` | Cloudflare   | `cloudflare` | Cloudflare   |
| `exa`        | Exa          | `exa`        | Exa          |
| `github-cli` | GitHub CLI   | `github`     | GitHub       |
| `githits`    | GitHits      | `githits`    | GitHits      |
| `linkup`     | Linkup       | `linkup`     | Linkup       |
| `metabase`   | Metabase     | `metabase`   | Metabase     |
| `parallel`   | Parallel     | `parallel`   | Parallel     |
| `railway`    | Railway      | `railway`    | Railway      |
| `tavily`     | Tavily       | `tavily`     | Tavily       |
| `twenty`     | Twenty       | `twenty`     | Twenty       |
| `unleash`    | Unleash      | `unleash`    | Unleash      |

## Contribute a new evaluation (Malm)

New evaluations use the [Malm CLI](https://docs.malmhq.com) pinned in
`package.json`. Run it as `pnpm exec malm`.

1. **Author.** Create `malm/evaluations/<product>-<UTC timestamp>/eval.json`
   using the [Malm eval.json reference](https://docs.malmhq.com/reference/eval-json).
   Its JSON Schema ships in the package at
   `node_modules/@malmhq/malm/skills/malm-eval-setup/references/eval-config.schema.json`.
   Give it a human-readable `name` and no `evaluation_id`: Malm records the
   server ID in `.malm/eval.lock.json` beside the configuration, which you
   commit with it. The authoring rules in the Intermesh steps below (product
   identity, exact pins, read-only by default, fast/small model) still apply.
2. **Validate** with `pnpm eval:validate`. It runs Malm's local schema check
   only; it never signs in or uploads.
3. **Synchronize and run** (authorized machine only), following the
   [Malm quickstart](https://docs.malmhq.com/getting-started):

   ```sh
   pnpm exec malm eval setup --config malm/evaluations/<name>/eval.json --input <file>
   pnpm exec malm eval execute --evaluation <evaluation-id> --dry-run
   pnpm exec malm eval execute --evaluation <evaluation-id>
   ```

   Setup uploads only the files you name. Repeat `--input` for every file the
   evaluation uses, such as a `preparation.script` and anything it reads, with
   paths relative to `eval.json`; leave it out when there are none. For many
   files, pass `--input-manifest <file>` instead.

Publishing Malm results under `reports/` is not set up yet; do not hand-build
a bundle.

## Existing Intermesh evaluations

Do not author new evaluations in this format. These steps remain for the
existing evaluations under `.intermesh/evaluations/` and their reports.

1. **Author.** Create `.intermesh/evaluations/<product>-<UTC timestamp>/eval.json`
   using the
   [Intermesh 0.4.6 authoring schema](https://github.com/themalmicompany/intermesh/blob/936ebfeb6d7d02df9a34950a5d0bf81ae22dbdc5/packages/contracts/src/eval/config/eval-config.schema.ts),
   which matches the CLI pin in `package.json` (update this link when the pin
   changes).
   - Use the [product identity](#product-identities) rules above.
   - Pin the candidate to an exact package version or full Git commit.
   - Define realistic scenarios and evidence-based checks.
   - Read-only by default; mutations require a disposable environment,
     per-trial reset, and cleanup.
   - Use a current-generation fast/small model: prefer Luna; Haiku, Sonnet, or
     DeepSeek Flash are acceptable when the selected agent supports them.

2. **Validate.**

   ```sh
   pnpm exec inter --project-dir . eval setup <name> --check-only
   ```

   This validates the configuration and reports missing local credential
   values. It does not authenticate credentials, check endpoint reachability,
   or prepare or execute the candidate. Fix configuration errors before
   preparing. The repository-wide `pnpm eval:validate` remains the merge gate.

3. **Prepare** (authorized machine only).

   ```sh
   pnpm exec inter --project-dir . eval setup <name>
   ```

   Validation alone does not install the candidate or check readiness. Resolve
   preparation errors before running. Keep credentials outside Git and chat.

4. **Run** (authorized machine only).

   ```sh
   pnpm exec inter --project-dir . eval run <name>
   ```

   Keep credentials and raw evidence outside Git. Do not run production writes
   or assume a request grants authorization.

5. **Review.** Inspect the run, external grader findings, agent
   self-assessments, limitations, and every intended public trace. Check for
   private data. A completed execution can contain failed or unassessable
   trials; preserve the recorded verdicts. Do not regrade or edit results to
   improve a score.

6. **Export** using the run ID reported by the CLI.

   ```sh
   pnpm exec inter --project-dir . eval results <name> --run <run-id> --export reports/evaluations
   pnpm reports:catalog
   pnpm check
   ```

   Review the exported `reports/evaluations/<product>-<UTC timestamp>/` bundle
   before staging. Commit only `results.json`, `report.html`, the public
   `traces/<trial-id>.json` declared available in its manifest, and the
   regenerated `catalog.json`. Preserve native bytes; do not copy private
   evidence directories. If an export contains private data, do not publish it
   or redact it by hand: correct the inputs and obtain authorization before
   creating a new safe run.

7. **Open a pull request** with the authored config, reviewed public bundle,
   source run ID, safety boundary, and exact verification commands. Link the
   request issue if there is one. Never run the R2 publisher as part of a
   contribution.

## Pull requests

- Keep changes small and focused; do not edit other evaluations' scenarios or
  results.
- Fill in the pull request template: what changed, safety boundary, and the
  verification commands you ran.
- All required checks must pass.

By submitting a contribution, you agree that it may be distributed under the
repository's [Apache License 2.0](LICENSE).
