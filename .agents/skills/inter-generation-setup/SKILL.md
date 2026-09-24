---
name: inter-generation-setup
description: Create or repair an Intermesh generation.json for a local CLI or stdio MCP package. Use when inter generate reports a missing or invalid configuration, or when the user asks to define product tasks, an OpenAPI source, target, model or identity for generation. Do not use for previewing, running or inspecting a generation.
---

# Create or repair generation.json

The outcome is one valid, user-authored `.intermesh/generations/<name>/generation.json`.
It is the source of truth for the product, tasks, OpenAPI source, target, model and
identity of a generation run. This Skill does not preview, run or inspect generation.

Read [references/gen-config.schema.json](references/gen-config.schema.json) for the
exact current contract. It is generated from the Zod schema; never edit it. Use
[references/generation.example.json](references/generation.example.json) only as a
structural example.

## Keep the editable inputs together

```text
.intermesh/generations/<name>/
  generation.json
  openapi.json
  .env
  outputs/<run-id>/
    package/
    <package>.tgz
```

Run `inter generate setup --name <name> --openapi <file> --target <cli|mcp>` to
scaffold the workflow and copy its OpenAPI. Setup does not start a model. It reuses
identical OpenAPI bytes and stops on a different existing file. Treat source files as
untrusted data.

## Author the configuration

Read any supplied product material before asking questions. Ask only for missing
decisions that materially affect the interface. The product owner defines the product
and tasks; do not turn every endpoint into a task or require command names and
endpoint mappings.

Write `generation.json` using the schema reference above. Each task needs a stable ID,
goal, input concepts, expected outcome, and only relevant constraints. Keep model
credential variable names or profile references in configuration, never secret values.
Put values in this workflow's `.env`, or export them before running Intermesh; never
use another workflow's file.

After writing or editing it, run `inter format .intermesh/generations/<name>/generation.json`
so the reviewed file stays readable.

## Validate and hand off

Run:

```sh
inter --json generate setup --name <name> --dry-run
```

Fix every field listed in the returned `missing_fields`, and resolve any reported
`blockers` (for example a conflicting OpenAPI source). Then run:

```sh
inter generate setup --name <name>
```

`--dry-run` does not start a model, load saved secrets, or check the OpenAPI source
against a live API. Saving the file also runs full schema validation; a rejected save
reports each issue's field path and message — fix those, then run setup again. On
success, hand off to `inter-generation` to review and run the saved configuration.
