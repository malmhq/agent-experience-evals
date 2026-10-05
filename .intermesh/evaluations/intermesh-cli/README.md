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

Each trial runs `preparation/install-intermesh-skills.sh` before the agent starts.
It uses `inter --json eval setup skill-bootstrap` to install all five official
skills, their references, and the managed-skill ownership manifest. The pinned
CLI has no standalone skill-install command: normal setup installs skills before
reading the evaluation configuration. The script requires the bootstrap config
to be absent and accepts only `EVAL_CONFIG_MISSING`, preventing candidate
preparation or credential prompts. This also initializes the trial's Intermesh
workspace, without creating an evaluation contract. Skills are discoverable
before the agent starts without expanding the user prompt. Trial workspaces are
disposable; no host files are changed.

## Setup and first run

Use Node.js 22+ and pnpm 11.21.0, then install the pinned dependencies:

```sh
pnpm install --frozen-lockfile
pnpm exec inter --json eval setup intermesh-cli --check-only
pnpm exec inter eval setup intermesh-cli
```

Interactive setup can privately collect credentials and save them beside
`eval.json` in an ignored `.env`. JSON and dry-run setup do not prompt or save
credentials. Never commit that file. Execution also requires Docker and the
Intermesh evaluation runtime.

Start with one Codex/Luna trial:

```sh
pnpm exec inter --json --dry-run eval run intermesh-cli --scenario discover-cli-workflows --coding-agent codex --model gpt-6-luna --repetitions 1
pnpm exec inter --json eval run intermesh-cli --scenario discover-cli-workflows --coding-agent codex --model gpt-6-luna --repetitions 1 --yes
pnpm exec inter eval results intermesh-cli
```

`--yes` authorizes the selected execution and its model-provider API usage.
The full configuration schedules 18 trials: two scenarios, three agent/model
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

Raw execution evidence remains private under `~/.intermesh`. No run reports are
published by this setup change.
