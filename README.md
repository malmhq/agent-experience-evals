# Agent Experience Evals

Public [Malm](https://malmhq.com) evaluation configurations for measuring how coding agents (Claude Code, Codex, OpenCode) use real CLIs, MCP servers, and plugins.

## Structure

```text
evaluations/
└── <product>/
    └── <suite>/
        ├── eval.json              # Malm v1 evaluation contract
        ├── .malm/eval.lock.json   # Optional lock file from `malm eval setup`
        ├── inputs/                # Optional scenario files or setup scripts
        └── README.md              # Optional scope & setup notes
```

This repository contains **only declarative evaluation configurations** powered by `@malmhq/malm` — no custom code and no committed static report bundles.

## Quick start

```sh
pnpm install
pnpm check     # Validate all evaluations with `malm format --check`
pnpm format    # Format all evaluations in place with `malm format`
```

To set up and run an evaluation against Malm:

```sh
pnpm exec malm eval setup --config evaluations/<product>/<suite>/eval.json
pnpm exec malm eval execute --evaluation <id> --dry-run
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [AGENTS.md](./AGENTS.md) for authoring guidelines.
