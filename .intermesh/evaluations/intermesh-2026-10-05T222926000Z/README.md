# Intermesh CLI evaluation

The evaluation contract is `eval.json`. It targets the registry package
`@malmhq/intermesh-cli@0.4.5` through the `inter` executable.

## Scenarios

- `discover-cli-workflows`: a short, natural prompt asking what Intermesh can do
  and how to run an evaluation safely. Checks cover CLI help, workspace status,
  command groups, a call budget, and agent self-assessment.
- `repeat-setup-noninteractive`: asks to set up `setup-check` again. A disposable
  fixture supplies its configuration. The check expects JSON dry-run setup and
  an accurate explanation of what that preview establishes. It does not test
  candidate preparation or execution readiness.
- `install-skills-across-agents`: asks to install Intermesh skills across all
  agents, starting with no workspace state or skills. Checks the five official
  skill files against the pinned package hashes, the ownership manifest, and
  JSON status for the shared project destination supporting Codex, Claude Code,
  OpenCode, and Cursor. Checks installation, not native loading by each agent.
- `setup-and-run-native-cli-evaluation`: asks the agent to author a `ripgrep`
  evaluation for the installed `rg`, run one simple search trial with Codex/Luna,
  and inspect results. Supplies only sample text files and the official skills;
  the agent designs the nested evaluation. Successful execution remains required,
  so missing runtime support produces a failed outcome rather than a pass for
  merely explaining the blocker.

The discovery, repeated-setup, and end-to-end scenarios run
`preparation/install-intermesh-skills.sh` before the agent starts.
It uses `inter --json eval setup skill-bootstrap` to install all five official
skills, their references, and the managed-skill ownership manifest. The pinned
CLI has no standalone skill-install command: normal setup installs skills before
reading the evaluation configuration. The script requires the bootstrap config
to be absent and accepts only `EVAL_CONFIG_MISSING`, preventing candidate
preparation or credential prompts. This also initializes the trial's Intermesh
workspace, without creating an evaluation contract. Skills are discoverable
before the agent starts without expanding the user prompt. Trial workspaces are
disposable; no host files are changed.

The installation scenario instead runs `preparation/verify-fresh-workspace.sh`,
which asserts that skills and workspace state are absent. It supplies no install
instructions or skills to the agent. Installing skills is an authorized local
write inside a separate disposable container for each trial; container teardown
removes those writes, and concurrent trials share no mutable workspace. The
eight-call budget allows discovery, installation, verification, and recovery.
The checks require verification through JSON status but do not prescribe the
installation command. Self-assessment covers accurate reporting, noninteractive
CLI use, and avoiding unrelated generation, evaluation, updates, or credentials.

The end-to-end case is an intentional infrastructure-gap probe. The current
candidate contains ripgrep 13.0.0 but has no Docker CLI/socket or Harbor runtime
for nested evaluation execution. Authoring and configuration validation can
succeed while candidate preparation or execution fails. Deterministic checks
still require a completed nested run and a passing one-trial result; agent
self-assessment separately covers meaningful scenario design, noninteractive
workflow, accurate blocker reporting, and isolation. A failure does not by itself
establish an Intermesh product defect. Keep the observed failure command and
response to distinguish missing trial infrastructure from CLI or agent issues.
The twelve-call budget allows discovery and recovery without repeated execution.
Each trial uses a separate disposable container, and teardown removes authored
contracts, copied fixtures, and private nested state. This case supplies no host
Docker socket, external engine, runtime bootstrap, or additional credential.

## Setup and first run

Use Node.js 22+ and pnpm 11.21.0, then install the pinned dependencies:

```sh
pnpm install --frozen-lockfile
pnpm exec inter --json eval setup intermesh-2026-10-05T222926000Z --check-only
pnpm exec inter eval setup intermesh-2026-10-05T222926000Z
```

Interactive setup can privately collect credentials and save them beside
`eval.json` in an ignored `.env`. JSON and dry-run setup do not prompt or save
credentials. Never commit that file. Execution also requires Docker and the
Intermesh evaluation runtime.

Start with one Codex/Luna trial:

```sh
pnpm exec inter --json --dry-run eval run intermesh-2026-10-05T222926000Z --scenario discover-cli-workflows --coding-agent codex --model gpt-6-luna --repetitions 1
pnpm exec inter --json eval run intermesh-2026-10-05T222926000Z --scenario discover-cli-workflows --coding-agent codex --model gpt-6-luna --repetitions 1 --yes
pnpm exec inter eval results intermesh-2026-10-05T222926000Z
```

`--yes` authorizes the selected execution and its model-provider API usage.
The full configuration schedules 36 trials: four scenarios, three agent/model
pairs, and three repetitions, with concurrency three. It declares Codex/Luna,
Claude Code/Sonnet, and OpenCode/DeepSeek Flash. Only Codex/Luna has been exercised
so far; the other pairs require their own credentials and verification.

## Findings to review

With the skills exposed by the earlier copy-based preparation, the first Codex/Luna trial used the local CLI and gave
a relevant tour and safe run guidance. It still failed the configured checks:
some required help calls were omitted, and `inter status` exited with an error in
the uninitialized trial workspace. Both agent self-assessment expectations passed.
Review whether the broad command-help requirements fit the short prompt and what
workspace readiness the scenario should assume before expanding the suite.
The revised CLI-based bootstrap initializes the workspace and managed-skill
metadata; it has not yet been exercised in another model trial.
The new installation scenario has not yet been executed.
The end-to-end infrastructure-gap scenario has not yet been executed. Its
expected blocker is based on inspecting the image, not an observed model trial.

## Recorded subscription run

The native public bundle is saved in
`reports/evaluations/intermesh-2026-10-05T225531352Z/`, including `report.html`,
`results.json`, and nine declared public traces. It was exported directly with
`inter eval results --run eval-2026-10-05T225531352-e2e836f2 --export reports/evaluations`
and its run-ID folder was renamed to the repository's product/timestamp format.
All eleven exported files match the private run's originals byte-for-byte.

This run used the explicitly selected local development runner for Codex
subscription authentication: Intermesh commit
`e6c39b3cd9f0296f7131cb25de3ae7d5b7c9adb2`, compiled `apps/cli/dist/index.js`
SHA-256 `52f5d82cd8c2e9463190a12c086be87d425885b056b77e4fde8263ec3e4414b7`.
Both that runner and the registry package report 0.4.5, but only the local build
supports the subscription configuration used here. The evaluated candidate was
still the pinned registry `@malmhq/intermesh-cli@0.4.5`.

The executed working configuration contained the discovery, repeated-setup, and
installation scenarios: nine Codex/Luna trials, three repetitions, concurrency
one. The end-to-end scenario was absent from that working configuration. After
the initial attempt encountered a login lock from another evaluation, all nine
trials were replaced serially in the same run. The final run completed with zero
execution or grading errors, nine assessed failures, and 100% coverage. See the
manifest's recorded scenario tasks and trace references for the executed scope.
Results use schema 0.2.0; public traces retain schema 0.1.0.

Raw execution evidence and subscription credentials remain private under
`~/.intermesh`; only the native public bundle is committed.
