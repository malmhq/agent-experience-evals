---
name: inter-evaluation
description: Authorize and run an Intermesh CLI, MCP or plugin interface evaluation, inspect saved results and logs, or recover from execution blockers. Use for run scope, safe --yes authorization, assessment coverage and execution failures. Use inter-eval-setup to create or repair eval.json; do not edit evaluation configuration here.
---

# Execute an evaluation

The outcome is either an explicitly authorized evaluation run or a clear reason
why it cannot start. This Skill does not author or change `eval.json`.

If `eval.json` is missing or invalid, stop and use `inter-eval-setup`. Do not
guess scenario requirements, source details, client models or environment names.

## Review execution scope

Run scope is defined only by the current `eval.json`:

```text
scheduled trials = scenarios × coding agents × repetitions
```

Before authorization, identify the evaluation name, scheduled trial count,
coding agents and configured environment-variable names. Explain that execution
may use model-provider APIs and candidate-facing environment values. A variable
name is not a secret; never request, print or save its value in chat, commands,
configuration or reports.

## Authorize

For a human in an interactive terminal:

```sh
inter eval run <name>
```

Review the displayed scope and approve only when the user has explicitly agreed.
If the prompt is declined, no candidate, coding agent or configured environment
value has been used.

For non-interactive or JSON use, the user must explicitly authorize the same
scope:

```sh
inter --json eval run <name> --yes
```

`--yes` confirms reviewed scope; it does not override `eval.json`, grant access
to missing credentials, or authorize unrelated live actions.

## Preview a run

Setup and run load the .env beside the selected eval.json automatically. Exported
environment variables take precedence, even when empty; unset an empty export to
use a saved value. Other folders are not searched.
If credentials are missing, use setup --check-only for names, purposes and the
exact file path. Ask the user to run interactive inter eval setup <name> to enter
missing values privately and save them locally. Never ask for secrets in chat.
JSON and dry-run modes never prompt or save values. Results do not need credentials.

Use a dry run to inspect the current configuration without requesting
authorization or starting anything:

```sh
inter --json --dry-run eval run <name>
```

It reports the interface, scenario IDs, clients, trial count and configured
environment-variable names. It checks prepared input identity, installed clients,
credential availability, the local image and Harbor executable without starting
trials. It never prints environment values. Live provider and candidate/API
connectivity are not verified by this preview.

`inter --dry-run eval setup <name>` is equivalent to `setup --check-only`.
Do not use `--dry-run` with `inter eval results`: results are already read-only.

## Inspect results and logs

Interpret results as evidence about the agent experience of the evaluated CLI, MCP
or plugin: discovery, understanding, use, recovery and verification of realistic tasks.
A passing trial may still expose interface friction. A failed requirement can
reflect agent behavior, an interface limitation or an unsuitable requirement;
missing evidence and grader errors need separate diagnosis.

Read debrief alongside the recorded calls and responses. For a useful finding,
explain what was missing or confusing, its effect on the task, any workaround and
the suggested improvement. Link supporting evidence when available. Label feedback
as agent-reported unless independently checked; do not assume the report or grader
has performed that check. Highlight supported findings even when all checks pass.
Do not describe a configured pass rate as complete task correctness, or treat a
call-budget failure alone as proof that the interface is defective. Explain any
known outcome gaps and activity outside the evaluated interface's call count.

```sh
inter eval results <name>
inter eval results --run <run-id>
inter eval results <name> --scenario <scenario-id>
inter eval results --run <run-id> --scenario <scenario-id> --logs --tail 100
inter eval results --run <run-id> --export <directory>
inter eval run <name> --yes --export <directory>
```

Default results select the latest run. Scenario-only selection shows its saved
history across runs. Logs use the same selection; --tail limits matching timeline
entries per run (default 100, maximum 10000) and requires --logs. Scenario filtering
happens before the limit; run-wide entries remain included and labelled.
Repeat results while a run is active to inspect saved progress;
there is no follow mode. Reading results never reruns grading or contacts Docker.

Explain execution status separately from scenario verdicts, run pass rate and coverage.
Each trial has a verdict, not a percentage. Run and coding-agent summaries
count trials equally: pass rate is passed / (passed + failed), and coverage is
(passed + failed) / scheduled trials. Always show counts alongside percentages;
unassessable, error and not-graded trials reduce coverage. Rerunning a trial replaces its result in the same run; other runs remain separate.
Results include saved candidate/runtime identity, individual trial verdicts, recorded
failures, task/debrief durations, Harbor-reported per-phase usage/cost, and evidence
collection summaries. Usage may be cumulative for resumed sessions, so do not total
task and debrief values. Missing timings, usage or versions are unknown, not zero. Docker states are recorded observations, not live
health checks or proof of why a trial failed. Artifact counts describe collection
outcomes; a failed export does not prove that the requested file was absent.
A 100% pass rate with partial coverage is not a complete pass. A failed check is a measured mismatch;
a grader error is an Intermesh assessment problem. Missing assessments reduce
coverage. Agent debrief feedback is reported, not independently verified.

The combined timeline reads saved `results/logs.jsonl` entries from Intermesh,
Harbor, Docker, coding agents, debrief and grading. Output includes collection gaps,
truncation information and the saved-log path. Timestamp ordering is approximate:
sources can arrive late or use collection time when their timestamp is missing.
Original Harbor and coding-agent histories remain private evidence links.
Inspect them locally when needed, and do not paste secrets into reports or chat.

Every finalized run writes `results/report.html`, `results/results.json` and redacted public traces. The versioned JSON excludes raw observations, evidence paths, credentials and machine-local paths.
Result artifacts use schema version `0.2.0` and expose `auth_method` per agent and
trial. Trace artifacts retain version `0.1.0`. Subscription trials retain token
usage in result summaries and show unavailable per-trial charges, rather than
Harbor's API-price estimate. Saved legacy API-key runs remain readable. Refer to
the setup Skill for subscription login and credential references; there is no
automatic switch to paid API access when subscription authentication fails.
Dry run does not establish live model access or remaining subscription quota.
If provider evidence rejects the selected model, hand off to `inter-eval-setup`
to choose an available model under the same login while retaining subscription
auth. Preview the corrected scope, then rerun only the affected agent or trials
when authorized. Do not treat a model-access failure as an interface defect or
silently recover through API billing.
`--export` copies these artifacts into `<directory>/<run-id>/` without overwriting an existing run. Use it with `eval run` for immediate export or `eval results` for a saved run. Review content before publishing.

## Current implementation boundary

Execution supports Codex, Claude Code and OpenCode. Run uses the candidate
prepared by setup; it does not fetch or rebuild its source. If source files,
source identity or build settings change, use `inter-eval-setup` and prepare again.
Plugins require a compatible native format for every configured coding agent.
Declared skills, MCP servers and extension folders are inventory, not proof of
activation. Inspect recorded calls and output files to establish observed use;
configured review expectations remain agent self-assessment.
For source selection, installation limits or preparation failures, follow that
Skill's candidate-source reference rather than changing configuration here.
Scenario preparation copies declared input files into each isolated trial and runs
the declared Bash script before the task. Review these scripts as part of run
authorization. Failed preparation stops the trial, not an interface check; inspect
the linked preparation log and retained inputs. Dry run reads inputs but never
executes scripts.

Call observations use task trajectories and coding-agent-native tool events. Compound
shell commands, missing records and uncollected files can make checks
unassessable. Counts are partial rather than proof of all agent behavior.
Cancelled runs preserve whatever evidence was collected; not every file is guaranteed.

Do not use legacy `prepare`, `logs`, `evidence`, `view` or old result commands as
a workaround. They depend on the retired plan and approval workflow.

## Recover

| Blocker | Action |
|---|---|
| `EVAL_CONFIG_MISSING` or `EVAL_CONFIG_INVALID` | Use `inter-eval-setup`, then rerun setup. |
| `EVAL_RUN_AUTHORIZATION_REQUIRED` | Review the scope, then rerun with `--yes` only after explicit approval. |
| `EVAL_RUN_AUTHORIZATION_DECLINED` | Make no assumptions about execution; review scope and rerun only if authorized. |
| `EVAL_ENVIRONMENT_VALUE_MISSING` | Export every variable named in the error in the terminal running Intermesh, then repeat the dry run. Never place secret values in eval.json. |
| `EVAL_RUN_FAILED` | Read the reported prerequisite and dry-run again after correcting it. Inspect saved results if a run was created. Do not retry paid/live execution without authorization. |
| `EVAL_RESULTS_READ_FAILED` | Check evaluation/run/scenario selection and saved-file permissions. Preserve evidence; results do not repair records. |
| `EVAL_LOG_TAIL_INVALID` | Use --logs --tail with an integer from 1 to 10000. |

## Run one cell or replace saved results

For a new selected run, use:

```sh
inter --json --dry-run eval run <name> --scenario <scenario-id> --coding-agent <agent> --model <model> --repetitions 1
inter --json eval run <name> --scenario <scenario-id> --coding-agent <agent> --model <model> --repetitions 1 --yes
```

For an existing scenario and agent/model cell, use the report's copy button. This
reruns all saved repetitions in that cell, replaces their results and evidence,
then regenerates the full run's public result artifacts:

```sh
inter --json --dry-run eval run --run <run-id> --scenario <scenario-id> --coding-agent <agent> --model <model>
inter --json eval run --run <run-id> --scenario <scenario-id> --coding-agent <agent> --model <model>
```

To replace only one trial, use its trial ID:

```sh
inter --json eval run --run <run-id> --trial <trial-id>
inter --json eval run --run <run-id> --trial <trial-a> --trial <trial-b> --concurrency 5
inter --json eval results --run <run-id> --trial <trial-id>
```

Repeat `--trial` to replace several saved trials in one batch. All selected trials
must use the same saved agent/model, with equal selected trial counts per
scenario. Duplicate or unknown IDs are rejected before replacement.
Explicit rerun selections execute without a confirmation prompt.
`--concurrency 1–8` overrides execution concurrency for saved trial or cell retries
only; it does not change the saved run configuration. One command holds the run
lock while its trials execute concurrently, then refreshes the full HTML/JSON
report pair. Separate commands cannot update the same run simultaneously.


Run-ID commands do not need an evaluation name or the original eval.json.
Reruns use saved configuration, the recorded candidate image and retained preparation
inputs. Supply required credentials through exported environment variables.
The replacement is recorded even if execution fails or is cancelled. Only one
execution operation can modify a run at a time. An active or locked run must finish
before another rerun can start. A failed prerequisite check preserves the old result.

If report generation fails, recover without another execution:

```sh
inter eval results --run <run-id> --refresh
```

The report's Copy rerun command action copies this same CLI operation. Reload the
local report after completion. Previously exported copies do not update automatically.

## Append scenarios and trials to a saved run

Add the new scenarios to the evaluation's `eval.json`, then select them explicitly:

```sh
inter --json --dry-run eval run tavily --run <run-id> --append --scenario new-a --scenario new-b
inter --json eval run tavily --run <run-id> --append --scenario new-a --scenario new-b --yes
```

Only these scenarios execute. The same run's HTML and JSON reports include the
original results and additions. Saved agent/model pairs and the original repetition
count are used by default. Optional `--coding-agent` and `--model` narrow the batch;
`--repetitions N` adds N trials per selected scenario/agent/model combination.

For more trials on an existing scenario, omit the evaluation name:

```sh
inter eval run --run <run-id> --append --scenario existing --repetitions 2 --yes
```

Existing scenarios use saved definitions and preparation inputs. New scenarios import
only their definitions and preparation inputs from the named evaluation; the candidate,
agent settings and existing results stay unchanged. Append never replaces a trial.
Failed or cancelled additions remain in the run and can be retried with trial or cell
rerun commands. Review scripts, scope and additional costs before authorizing execution.
Reload the local report after completion; exported copies remain unchanged.
