# SlashInfra si CLI: setup notes

Draft. Not yet synchronized with a Malm server or run.

Evaluates the `si` CLI 0.1.4 (`si-linux-x64`, checksum from
`https://downloads.slashinfra.com/cli/v0.1.4/checksums.txt`) on two baseline
tasks in the user's own words:

- `onboarding`: onboard the user and set up a machine. Starts with si signed
  in and no VMs; passes when the agent creates and checks one VM.
- `claude-code-posthog`: clone the PostHog repository into the user's existing
  VM and start Claude Code there. Starts with one VM, `dev`, restored from a
  snapshot where Claude Code is signed in; passes when `si agent run --agent
claude` succeeds and the review confirms the clone.

Both tasks create, change and delete VMs, so they run only against a dedicated
SlashInfra organization that holds nothing else.

## Fixture (once, on an authorized SlashInfra account)

1. Create a SlashInfra organization named `Malm Evals`, used only for this
   evaluation. The preparation scripts refuse to run with a key from any other
   organization, because they delete every VM in its `default` project.
2. Build the `claude-ready` snapshot in that organization's `default` project:

   ```sh
   si create --name claude-build
   si shell claude-build   # run claude, finish its sign-in, quit, exit
   si snapshot create claude-build --name claude-ready
   si snapshot ls          # wait until it is ready
   si rm claude-build
   ```

   Sign Claude Code in with an account or API key reserved for this
   evaluation: every `claude-code-posthog` trial uses it and spends its tokens,
   and anyone who can read the snapshot can use it.

3. Create an API key for the `Malm Evals` organization with the permissions
   to create, list and delete VMs, run commands and run agents. Store it as a
   Malm connection in your own terminal; it asks for the key at a hidden
   prompt:

   ```sh
   pnpm exec malm connections add slashinfra-eval --destination https://api.slashinfra.com --field value
   ```

The agent can read the key during a trial; Malm redacts it from evidence. The
worst a trial can do is change VMs in `Malm Evals`, which the next preparation
deletes.

## Per-trial reset

Each scenario has its own preparation script. Both sign si in with the key and
delete every VM in the organization's `default` project; `prepare-claude-code.sh`
then creates `dev` from `claude-ready` as the default VM with a 3-hour `--ttl`.
Settings keep `concurrency` at 1 so trials never share VMs.

## Teardown

After a run, delete the VMs the last trial left (onboarding VMs have no
`--ttl`). When the evaluation is retired, also remove the snapshot, the Malm
connection and the key:

```sh
si ls                       # then si rm <id> for each VM
si snapshot rm claude-ready
pnpm exec malm connections delete slashinfra-eval
```

`malm connections delete` only stops Malm from delivering the key. Revoke the
key on the SlashInfra [API keys](https://app.slashinfra.com/keys) page, sign
Claude Code's eval account out or revoke its key, and delete the `Malm Evals`
organization.

## Synchronize and run (authorized machine only)

```sh
pnpm exec malm eval setup --config malm/evaluations/slashinfra-2026-12-09T203155000Z/eval.json --input prepare-onboarding.sh --input prepare-claude-code.sh
pnpm exec malm eval execute --evaluation <evaluation-id> --dry-run
```

Commit the `.malm/eval.lock.json` that setup writes. The dry run lists the
models the server serves; replace `claude-haiku-5-5` or
`deepseek/deepseek-flash` if it reports `MODEL_NOT_ALLOWED`.

## Not yet verified against SlashInfra

Commands come from the SlashInfra docs. Unchecked: the `si ls --json` and
`si auth whoami` output the scripts parse, `--snapshot` taking a snapshot
name, and how long a full PostHog clone takes through `si exec`, whose timeout
is at most 30 seconds.
