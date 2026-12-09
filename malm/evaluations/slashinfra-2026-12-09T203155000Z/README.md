# SlashInfra si CLI: setup notes

Draft. Not yet synchronized with a Malm server or run.

Evaluates the `si` CLI 0.1.4 (`si-linux-x64`, checksum from
`https://downloads.slashinfra.com/cli/v0.1.4/checksums.txt`) on three read-only
tasks against one prepared VM.

## Fixture (once, on an authorized SlashInfra account)

1. Create a project named `malm-eval` used only for this evaluation.
2. Create the fixture VM and give it a known README and a 30-minute sleep
   timer:

   ```sh
   si create --project malm-eval --name eval-fixture --sleep 30m
   si exec eval-fixture --project malm-eval -c 'mkdir -p /home/user/app && printf "SlashInfra eval fixture: amber-falcon-42\n" > /home/user/app/README.md'
   ```

3. Create an API key limited to the `malm-eval` project with the fewest
   permissions that allow listing VMs, reading the sleep policy and running
   commands. Store it as a Malm connection in your own terminal; it asks for
   the key at a hidden prompt:

   ```sh
   pnpm exec malm connections add slashinfra-eval --destination https://api.slashinfra.com --field value
   ```

The agent can read this key during a trial; Malm redacts it from evidence.
`si exec` can also write inside the VM, so the read-only rule is checked by the
`read-only` expectations, not enforced by the key. To keep one trial from
affecting the next, `prepare.sh` resets the README and the 30m sleep timer
before every trial, and settings keep `concurrency` at 1. If a trial deleted or
otherwise broke the VM, the next preparation fails visibly: delete what is
left of `eval-fixture` and repeat step 2 before running again.

## Synchronize and run (authorized machine only)

```sh
pnpm exec malm eval setup --config malm/evaluations/slashinfra-2026-12-09T203155000Z/eval.json --input prepare.sh
pnpm exec malm eval execute --evaluation <evaluation-id> --dry-run
```

The dry run lists the models the server serves; replace `claude-haiku-5-5` or
`deepseek/deepseek-flash` if it reports `MODEL_NOT_ALLOWED`.
