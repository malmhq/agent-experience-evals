# SlashInfra si CLI: setup notes

Draft. Not yet synchronized with a Malm server or run.

Evaluates the `si` CLI 0.1.4 (`si-linux-x64`, checksum from
`https://downloads.slashinfra.com/cli/v0.1.4/checksums.txt`) on three read-only
tasks against one prepared VM.

## Fixture (once, on an authorized SlashInfra account)

1. Create a project named `malm-eval` used only for this evaluation.
2. Build the fixture disk once and save it as the snapshot
   `eval-fixture-golden`, then delete the build VM:

   ```sh
   si create --project malm-eval --name fixture-build
   si exec fixture-build --project malm-eval -c 'mkdir -p /home/user/app && printf "SlashInfra eval fixture: amber-falcon-42\n" > /home/user/app/README.md'
   si snapshot create fixture-build --project malm-eval --name eval-fixture-golden
   si snapshot ls --project malm-eval   # wait until it is ready
   si rm fixture-build --project malm-eval
   ```

3. Create an API key limited to the `malm-eval` project with the fewest
   permissions that allow creating, listing and deleting VMs, reading the
   sleep policy and running commands. Store it as a Malm connection in your
   own terminal; it asks for the key at a hidden prompt:

   ```sh
   pnpm exec malm connections add slashinfra-eval --destination https://api.slashinfra.com --field value
   ```

## Per-trial reset

`prepare.sh` deletes `eval-fixture` and creates it again from
`eval-fixture-golden` before every trial, with the 30m sleep timer and a
2-hour `--ttl` so a leftover VM deletes itself. Every trial therefore starts
from the same disk, whatever an earlier trial changed, and settings keep
`concurrency` at 1 so trials never share the VM. The snapshot is not a VM, so
`si ls` shows only `eval-fixture`.

The agent can read the key during a trial; Malm redacts it from evidence. The
key can write, so the read-only rule is checked by the `read-only`
expectations, not enforced by the key. The worst a trial can do is change or
delete VMs in `malm-eval`, which the next preparation replaces; do not put
anything else in that project.

## Teardown (when the evaluation is retired)

The `--ttl` only removes a leftover `eval-fixture`. Remove the rest so no
write-capable key or disk outlives the evaluation:

```sh
si rm eval-fixture --project malm-eval          # if it still exists
si snapshot rm eval-fixture-golden --project malm-eval
pnpm exec malm connections delete slashinfra-eval
```

`malm connections delete` only stops Malm from delivering the key. Revoke the
key itself on the SlashInfra [API keys](https://app.slashinfra.com/keys) page,
then delete the `malm-eval` project in the dashboard.

## Synchronize and run (authorized machine only)

```sh
pnpm exec malm eval setup --config malm/evaluations/slashinfra-2026-12-09T203155000Z/eval.json --input prepare.sh
pnpm exec malm eval execute --evaluation <evaluation-id> --dry-run
```

The dry run lists the models the server serves; replace `claude-haiku-5-5` or
`deepseek/deepseek-flash` if it reports `MODEL_NOT_ALLOWED`.
