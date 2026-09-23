# Agent Experience Evals

Agent Experience Evals is a public corpus of reproducible evaluations for the
CLI and MCP interfaces agents use. It uses Intermesh to run realistic tasks and
publishes reviewable, sanitized result projections for the Malm evaluations
directory.

## Source of truth

Every authored evaluation lives in:

```text
.intermesh/evaluations/<evaluation-name>/eval.json
```

`eval.json` is validated and executed by Intermesh. The `published/` directory
contains derived public data only; it never defines an evaluation.

Raw Intermesh runs remain private under `INTERMESH_HOME` (normally
`~/.intermesh`). They can include customer data or model output and must never
be committed.

## Development

This repository uses Node.js 22 or newer and pnpm 11.21.0.

```sh
pnpm install --frozen-lockfile
pnpm check
```

To validate authored configurations against the exact registry-published
Intermesh CLI pinned in `package.json`, run:

```sh
pnpm eval:validate
```

The current pin is `@malmhq/intermesh-cli@0.4.0`. Evaluation execution and
configuration validation are deliberately manual; they do not run in CI. To
run an evaluation after validating it, use the same pinned CLI:

```sh
pnpm exec inter --project-dir . eval run <evaluation-name>
```

## Publishing results

After reviewing a completed run locally, write Intermesh JSON results to a file
and publish its allowlisted summary:

```sh
pnpm publish-result -- \
  --evaluation github-cli \
  --results /absolute/path/to/results.json \
  --intermesh-version 0.4.0
```

The command writes an immutable summary under `published/v1/`. It excludes
prompts, tool arguments, tool output, agent feedback, and raw evidence by
construction. Review the generated diff before opening a pull request.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Please do not include credentials,
customer data, or raw model traces in issues, pull requests, or result files.

## License

Licensed under the [Apache License 2.0](LICENSE).
