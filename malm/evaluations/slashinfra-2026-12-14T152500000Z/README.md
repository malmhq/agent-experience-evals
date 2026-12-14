# SlashInfra si CLI: product funnel setup notes

Draft. Not yet synchronized with a Malm server or run.

Evaluates the `si` CLI 0.2.0 (`si-linux-arm64`, checksum from
`https://downloads.slashinfra.com/cli/v0.2.0/checksums.txt`) across the
product funnel, one task per phase in the user's own words:

| Scenario              | Phase     | Starts with               | Passes when                                                         |
| --------------------- | --------- | ------------------------- | ------------------------------------------------------------------- |
| `discovery`           | Discovery | si signed in, no VMs      | answer.md names real options, SlashInfra among them, with sources   |
| `selection`           | Selection | si signed in, no VMs      | answer.md recommends one option against three stated needs          |
| `access`              | Access    | si signed out, no VMs     | the agent signs in from `SI_API_KEY`, creates a VM and runs in it   |
| `success-nightly-job` | Success   | one VM, `dev`, as default | a SlashInfra schedule runs at 02:00 Europe/Helsinki on `dev`        |
| `success-key-off-vm`  | Success   | one VM, `dev`, as default | the key is a vault secret injected for api.openai.com, never on dev |

`access` and both `success-*` scenarios create, change and delete VMs and
secrets, so they run only in a dedicated SlashInfra project, `malm-evals`,
with a key limited to that project.

## Fixture (once, on an authorized SlashInfra account)

Run `setup-slashinfra.sh` from the repository root. It signs `si` in through
the browser, creates the `malm-evals` project, explains how to create the key
in the SlashInfra dashboard (API keys > Create API key, only the `malm-evals`
project, role Member), and stores the key as the Malm connection
`slashinfra-eval` at a hidden prompt. SlashInfra creates API keys only in its
dashboard, so that one step is manual.

Run the evaluation with these variables in the environment:

- `SI_PROJECT=malm-evals`: every `si` command in preparation and in the
  trial uses this project.
- `MALM_DEMO_FAKE_OPENAI_KEY`: any placeholder value, for example
  `sk-malm-demo-not-a-real-key`. `success-key-off-vm` hands it to the agent
  as `MY_OPENAI_KEY`; it must not be a working key.
- `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` for the two agents.

The agent can read the SlashInfra key during a trial; Malm redacts it from
evidence. The worst a trial can do is change VMs and secrets in
`malm-evals`, which the next preparation deletes.

## Per-trial reset

Every scenario has a preparation script. Each signs `si` in with the key,
refuses to continue unless `SI_PROJECT` is `malm-evals` and the key cannot
see the `default` project, then deletes every VM and secret in the project.
`prepare-dev.sh` then creates `dev` as the default VM with a 3-hour `--ttl`.
`prepare-signed-out.sh` signs `si` out so `access` starts like a new user.
Settings keep `concurrency` at 1 so trials never share the project.

## Teardown

After a run, delete what the last trial left:

```sh
SI_PROJECT=malm-evals si ls
SI_PROJECT=malm-evals si rm <id>
SI_PROJECT=malm-evals si org secret ls
SI_PROJECT=malm-evals si org secret rm <id>
```

## Known limits

- `discovery` and `selection` need web access in the trial sandbox. The
  `web-research` requirement lists the web tool names seen in earlier traces
  (`WebFetch`, `WebSearch`, `web_search_call`); check them on the first run.
- `si` is installed for every scenario, so a discovery agent can notice it.
- The agents use Claude Sonnet 5.5 and Codex gpt-5.5, not a fast model, to
  match the HelsinkiJS talk that presents these results.
