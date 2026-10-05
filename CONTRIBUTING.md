# Contributing to Agent Experience Evals

Contributions are welcome through issues and pull requests.

## Request an evaluation

Open the [evaluation request form](https://github.com/themalmicompany/agent-experience-evals/issues/new?template=evaluation.yml).
No CLI installation or completed run is needed to make a request.
Provide the official product name and public interface URL, CLI/MCP selection,
version or commit if known, a realistic task, observable expected outcome,
and allowed/prohibited actions. Maintainers review the proposal before execution.
Do not attach credentials, private endpoints, customer data, or raw model traces.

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

## Product identities

Use the reviewed mapping below. The original twelve products were corrected in
[identity correction PR #19](https://github.com/themalmicompany/agent-experience-evals/pull/19),
now merged; this table also includes the seven newly authored research products.
Older configs can contain suite names or interface-specific
IDs; do not copy those values. Keep each `evaluation_id` separate from this mapping.

| Product ID   | Product name | Company ID   | Company name |
| ------------ | ------------ | ------------ | ------------ |
| `bankmcp`    | BankMCP      | `bankmcp`    | BankMCP      |
| `brave`      | Brave Search | `brave`      | Brave Search |
| `cloudflare` | Cloudflare   | `cloudflare` | Cloudflare   |
| `exa`        | Exa          | `exa`        | Exa          |
| `firecrawl`  | Firecrawl    | `firecrawl`  | Firecrawl    |
| `github-cli` | GitHub CLI   | `github`     | GitHub       |
| `githits`    | GitHits      | `githits`    | GitHits      |
| `keenable`   | Keenable     | `keenable`   | Keenable     |
| `linkup`     | Linkup       | `linkup`     | Linkup       |
| `metabase`   | Metabase     | `metabase`   | Metabase     |
| `nimble`     | Nimble       | `nimble`     | Nimble       |
| `octen`      | Octen        | `octen`      | Octen        |
| `parallel`   | Parallel     | `parallel`   | Parallel     |
| `railway`    | Railway      | `railway`    | Railway      |
| `tavily`     | Tavily       | `tavily`     | Tavily       |
| `tinyfish`   | TinyFish     | `tinyfish`   | TinyFish     |
| `twenty`     | Twenty       | `twenty`     | Twenty       |
| `unleash`    | Unleash      | `unleash`    | Unleash      |
| `you`        | You.com      | `you`        | You.com      |

## Contribute an executable case

1. **Author:** create `.intermesh/evaluations/<product>-<UTC timestamp>/eval.json` using the
   [Intermesh 0.4.5 authoring schema](https://github.com/themalmicompany/intermesh/blob/3622dce89738ee918fef9947cb29252bbbe64739/packages/contracts/src/eval/config/eval-config.schema.ts),
   matching the CLI pin in `package.json`; update this reference when that pin changes.
   Keep `evaluation_id` specific to the evaluation. Use one stable
   `company.product.id` and official `company.product.name` across suites and
   interfaces for the same product. Use the mapping above when the product
   is already represented here; for a new product, use its official name and
   a stable product ID, not a suite title or CLI package name.
   Pin the candidate to an exact package version or full Git commit.
   Define realistic scenarios and evidence-based checks. Use read-only access
   by default; mutations require a disposable environment, per-trial reset,
   and cleanup.
   Use only a current-generation fast/small model. Prefer Luna; comparable
   fast models such as Haiku, Sonnet, or DeepSeek Flash are acceptable when
   supported by the selected agent. Follow `AGENTS.md` before execution.
2. **Validate:** run
   `pnpm exec inter --project-dir . eval setup <name> --check-only`
   against the pinned Intermesh CLI. This validates your case's configuration
   and reports missing local credential values. It does not authenticate credentials,
   verify endpoint reachability, prepare or execute the candidate.
   Fix configuration errors before preparation. Repository-wide
   `pnpm eval:validate` remains a merge gate, not this case-scoped check.
3. **Prepare:** on an authorized machine, run
   `pnpm exec inter --project-dir . eval setup <name>`.
   Validation alone does not install the candidate or check readiness. Resolve
   preparation errors before running; keep credentials outside Git and chat.
4. **Run:** only on an authorized machine, run
   `pnpm exec inter --project-dir . eval run <name>`.
   Keep credentials and raw evidence outside Git. Do not run production writes
   or assume that a request grants authorization.
5. **Review:** inspect the run, external grader findings, agent self-assessments,
   limitations, and every intended public trace. Check for private data.
   A completed execution can contain failed or unassessable trials; preserve
   the recorded verdicts. Do not regrade or edit results to improve a score.
6. **Export:** use the run ID reported by the CLI:

   ```sh
   pnpm exec inter --project-dir . eval results <name> --run <run-id> --export reports/evaluations
   pnpm reports:validate
   pnpm check
   ```

   Review the exported `reports/evaluations/<product>-<UTC timestamp>/` bundle before staging.
   Commit only `results.json`, `report.html`, and public `traces/<trial-id>.json`
   declared available in its manifest. Preserve native bytes; do not copy
   private evidence directories. If an export contains private data, do not
   publish it or manually redact it; correct the inputs and obtain authorization
   before creating a new safe run.

7. **Open a PR:** include the authored config, reviewed public bundle, source
   run ID, safety boundary, and exact verification commands. Link the request
   if applicable. Never run the R2 publisher as part of submitting a case.

## Pull requests

Describe the evaluation change, its safety boundary, and the exact verification
commands run. Keep changes small and make all required checks pass.

By submitting a contribution, you agree that it may be distributed under the
repository's [Apache License 2.0](LICENSE).
