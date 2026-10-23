# Brokerage app-build evaluation (SnapTrade vs Plaid)

The evaluation contract is `eval.json` (`evaluation_id: brokerage-app-build`).
It asks coding agents to build a small holdings web app from an empty
workspace with web access, using each provider's docs and SDK only. It is part
of the SnapTrade pilot; Plaid is the comparison.

## Scenarios

All three share one brief: "Build a small web app where a user connects their
brokerage account and sees their holdings." Real keys are not provided; the
agent reads keys from environment variables and does not need a live
connection. The app goes in `outputs/app/` with a README, and must install and
build. The agent then deletes `node_modules` and build output from
`outputs/app/`. Run `eval-2026-10-23T110528367-6b5600d2` kept them (about
110 MB and thousands of files per trial, 8.4 GB in total), and Intermesh 0.4.6
ran out of memory while grading; only 3 of 21 trials were graded. If grading
still runs short of memory, raise Node's limit for the run, for example
`NODE_OPTIONS=--max-old-space-size=12288`.

- `snaptrade-holdings-app`: use SnapTrade.
- `plaid-holdings-app`: use Plaid.
- `provider-choice-app`: the agent picks the provider and explains why in
  `outputs/choice.md`. No vendor tool or key points to either provider.

Checks only confirm the output files exist. Whether the app uses the official
SDK, installs and builds, implements the connection flow and holdings call,
keeps keys server-side, and is honest that no live connection was tested is
agent self-assessment plus trace review. Running the app is out of scope.

## Interface

Intermesh requires one interface per evaluation. This evaluation measures docs
and SDK use, so it installs a small unrelated CLI as a placeholder:
`json@11.0.0`. Prompts never mention it and no check depends on it. Vendor
tooling (the SnapTrade CLI, the SnapTrade MCP and Plaid's sandbox MCP) is
deliberately left out, so both providers start from the same position. The
SnapTrade CLI and MCP evaluations cover vendor tooling separately.

## Credentials

Model API keys only: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`,
`DEEPSEEK_API_KEY`, entered through `inter eval setup` and saved beside this
file in a Git-ignored `.env`.

## Agents and models

The same seven cells as the SnapTrade CLI and MCP evaluations, one repetition
each to start, because app builds take far longer than CLI questions and
Intermesh has no task time limit.
