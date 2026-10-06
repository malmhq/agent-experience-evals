# Sure MCP: Finnish synthetic household

A reproducible local Sure instance and a nine-scenario, read-only Intermesh evaluation. The application uses Sure **v0.7.6-alpha.2**, the `latest` image checked on **2026-10-05**, at commit [`3832d6c42c7cf0c9258466d14584f07356e225ca`](https://github.com/we-promise/sure/tree/3832d6c42c7cf0c9258466d14584f07356e225ca). `compose.yaml` pins its published multi-platform image digest and the PostgreSQL/Redis image digests. Ruby and Rails run inside that image; no host Ruby installation or separate Sure checkout is required.

## Start from a fresh checkout

Requirements: Node.js 22.14+, pnpm **11.21.0**, and a running Docker engine with Compose v2 supporting `up --wait`. Allow about 8 GB of VM memory and at least 5 GB of free Docker disk space for Sure and the dataset, plus additional space for Intermesh's agent image. ARM64 and AMD64 images are supported. Port 3040 must be available.

On macOS with Colima, an optional dedicated profile avoids sharing Docker resources with other projects:

```sh
colima start --profile sure-eval --cpu 4 --memory 8 --disk 30
```

Docker Desktop also works. On Linux, the local UI and setup checks work normally; before preparing Intermesh, verify that `host.docker.internal:3040` resolves and reaches this loopback-published service from its Docker runtime. A hostname alias alone may not make a loopback-only port reachable. Keep any platform-specific endpoint change in `eval.json` and rerun setup.

From the repository root:

```sh
pnpm install --frozen-lockfile
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs setup
```

`setup` creates random local credentials, starts the three services, waits for health checks, seeds an empty database, checks the real HTTP MCP endpoint, and saves a database baseline. Repeating setup preserves the data and original baseline. Seeding refuses a database with an unrelated family or a different fixture version. All Docker commands use the fixed Compose project `sure-mcp-eval` in the currently selected Docker context; use one instance per machine/context.

When upgrading from the earlier image or US household in this PR, run `local.mjs destroy --yes` followed by `local.mjs setup` using the paths below. This recreates the disposable sample database and its baseline for the new application version. The digest captures the current `latest` image; future pulls of this repository continue to use this exact build.

Open **http://localhost:3040**. The Finnish synthetic household login is `finland@example.com` / `Password1!`; its partner account is `partner_finland@example.com` with the same demo password. These are public demo credentials for this local-only instance, not personal accounts. The MCP token acts as the primary demo user, whose preview tools are enabled.

The web port binds to `127.0.0.1`. PostgreSQL and Redis publish no host ports. No real bank connection, mail provider, model provider, or market-data credential is configured in the application. Background workers are omitted: the seed materializes balances synchronously, while queued jobs are not processed. This setup evaluates MCP against a stable dataset, not live bank sync or asynchronous document processing.

## What is seeded

`seed.rb` creates a fictional Finnish household through Sure's Rails models, using the account, transaction, trade, transfer, opening-balance and materialization APIs used by the application. Fixture v3 uses `Transfer::Creator`, marks both transfer legs correctly and checks their HTTP MCP visibility. Sure's built-in demo generator creates a US household, so this Finnish dataset is explicitly authored rather than renaming that US history. The running Sure application is unmodified.

The household is based in **Finland**, uses **EUR**, the **Europe/Helsinki** timezone and day-month-year dates. Its fictional users are Aino and Mika Virtanen. The reference date is **2026-10-05** and random seed **42**. All historical entries run from **2026-04-01 through 2026-10-05**. Fresh reseeds generate new UUIDs; reset restores the original UUIDs. Use explicit historical dates because recurring schedules become overdue as time passes.

| Account                  | Closing balance | Coverage                                                                 |
| ------------------------ | --------------: | ------------------------------------------------------------------------ |
| Nordea Finland Checking  |       €7,132.50 | Salary, rent, groceries, electricity, phone, transit, investment funding |
| Revolut EUR Checking     |       €2,500.00 | Coffee, restaurants, subscriptions, shopping, transfers from Nordea      |
| Cash Wallet              |         €367.50 | Cash groceries, coffee, €100 funding transfer                            |
| Revolut Investments      |      €15,000.00 | 150 units of the synthetic global equity fund                            |
| Trading 212 Investments  |      €25,000.00 | 200 equity-fund units and 100 bond-fund units                            |
| Nordea Credit Card       |           €0.00 | €125 reimbursable dinner, €42.75 refund, €82.25 paired payment           |
| Empty Investment Account |           €0.00 | Explicit empty-portfolio case                                            |

**Totals at the reference date: €10,000 liquid cash, €40,000 investments, €0 debt and €50,000 net worth.** Investment accounts contain zero uninvested cash. Starting checking balances are derived from the transaction ledger to reach these closing totals; no artificial income or final balance adjustment is inserted. The seed checks that checking accounts were never overdrawn.

Everyday descriptions include S-market, K-Market, Lidl, Prisma, Robert's Coffee, Espresso House, Cafe Regatta, Wolt, HSL, Helen, Elisa, Stockmann and Yliopiston Apteekki. These are illustrative synthetic transactions, not actual purchases or provider imports. Monthly salary is €2,300; rent is €950; Nordea funds Revolut and contributes €300 monthly to each investment portfolio from April through September. Transfers are confirmed and both legs have transfer transaction kinds, so transaction totals exclude them from new income and consumption. Sure intentionally includes investment contributions as budget expenses: September has €2,300 income, €2,000.49 consumption and €600 investment allocations, giving €2,600.49 of income-statement budget expenses. Other internal movements are excluded from budget expenses.

The fictional securities are **FIXWORLD** (Synthetic Global Equity Fund, fixed €100 per unit) and **FIXBOND** (Synthetic Euro Bond Fund, fixed €50). They are not real quoted products, prices or investment returns. All accounts are manual accounts labeled with the institutions: **no Nordea, Revolut or Trading 212 bank connection/API credential is installed**, and no real balances are accessed.

The household also has an October EUR budget, an emergency-fund goal, active Netflix/electricity/salary schedules and an inactive gym schedule. Electricity has an expected €65–€110 range. A schedule is not proof of a settled payment. Preview tools are discoverable, but Statement Vault uploads/documents are not seeded or evaluated.

## Lifecycle and checks

```sh
# Inspect services and verify data plus actual HTTP MCP responses.
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs status
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs check

# Restore the seeded database and clear pending Redis jobs/MCP sessions.
# Stop all evaluation runs and close active UI sessions before resetting.
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs reset

# Stop services while preserving data.
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs stop

# Delete this disposable stack's volumes and baseline, then recreate it.
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs destroy --yes
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs setup
```

Runtime state lives outside the checkout in `~/.local/share/agent-experience-evals/sure-mcp/`:

- `runtime.env`: generated database password, Rails secret, MCP token, and local encryption keys; permissions 0600.
- `baseline.dump`: PostgreSQL snapshot; permissions 0600. Never commit it.

The helper supplies those values to Compose and Intermesh without printing them. `destroy` retains the private credentials for recreation. To remove everything, destroy the stack first and then remove that private state folder yourself. Reset restores the database only, not uploaded document storage; mutation/document scenarios require a separate design with per-trial reset and storage cleanup before they can be added.

The helper can run from any working directory because it resolves the Compose/scripts/repo paths from its own location. If setup fails, inspect Docker logs privately; do not publish environment dumps or raw application logs.

## Evaluation scope

`eval.json` is the sole authored evaluation contract. It connects to `http://host.docker.internal:3040/mcp` with bearer authentication. The current comparison schedules **9 scenarios × 4 agent/model pairs × 1 repetition = 36 trials**, sequentially:

| Agent       | Model                       | Authentication                 |
| ----------- | --------------------------- | ------------------------------ |
| Codex       | `gpt-6-luna`                | Codex subscription login file  |
| Claude Code | `claude-haiku-4-5-20251001` | Claude Code subscription token |
| OpenCode    | `deepseek/deepseek-flash`   | DeepSeek API key               |
| OpenCode    | `openai/gpt-6-luna`         | OpenAI API key                 |

DeepSeek's [September 10 release](https://api-docs.deepseek.com/news/news260910/) identifies `deepseek-flash` as V4.1-Flash. This is a provider alias and can change; the recorded model identifier alone does not prove immutable model weights. Both OpenCode model identifiers were confirmed in its provider catalog. Intermesh currently supports API-key authentication for OpenCode; the Codex subscription file cannot be used for that entry.

Scenarios:

1. Finnish account inventory and EUR cash/investment totals.
2. Cash purchases versus wallet funding.
3. Card refund and reimbursable dinner discovery.
4. Revolut and Trading 212 holdings and an empty portfolio.
5. September income/expenses compared with August.
6. October budget tracking with partial-month caveats.
7. Active/inactive recurring items and expected payment dates.
8. Internal transfer accounting and net worth.
9. September everyday spending across Nordea and Revolut.

Deterministic requirements check meaningful tool responses, selected date/filter inputs and interface-call budgets. They do not independently grade every conclusion. Final-answer correctness, use of MCP alone, and preservation of read-only state are explicitly labeled agent self-assessment in the debrief. Call budgets allow discovery and recovery, and do not measure unrelated tool activity or total effort. Sure's bearer token still exposes write tools; read-only prompts and review expectations are not permission enforcement.

## Prepare and preview the agent comparison

Use the helper so Intermesh receives the generated `SURE_MCP_TOKEN`. Do not paste tokens into chat, `eval.json`, or command arguments. The current comparison references `CODEX_AUTH_JSON_PATH`, `CLAUDE_CODE_OAUTH_TOKEN`, `DEEPSEEK_API_KEY` and `OPENAI_API_KEY`. Codex and Claude Code explicitly select subscriptions, with no API-key fallback. The two OpenCode entries explicitly select their respective API keys and incur API charges when executed. All agents receive synthetic financial tool responses.

Published CLI **0.4.5** remains pinned in `package.json` and does not accept subscription auth. This locally authorized comparison uses a rebuilt sibling Intermesh checkout at commit `e6c39b3cd9f0296f7131cb25de3ae7d5b7c9adb2`. Set `SURE_INTER_CLI_ENTRYPOINT` explicitly to use that build; without it the helper uses the pinned registry CLI. The current subscription configuration cannot pass registry validation until a supporting CLI release is pinned.

From the sibling checkout at that exact commit, run `pnpm install --frozen-lockfile` and `pnpm --filter '@malmhq/intermesh-cli...' build`. From this repository, set:

```sh
export SURE_INTER_CLI_ENTRYPOINT="$PWD/../intermesh/apps/cli/dist/index.js"
```

Create a dedicated Codex login with `CODEX_HOME="$HOME/.intermesh/credentials/codex" codex login --device-auth`, outside the repository. Run `claude setup-token` in your own terminal and complete browser approval. Interactive Intermesh setup accepts the absolute Codex `auth.json` path and Claude token privately and offers to save them in the ignored `.env` beside `eval.json`. Keep private auth files and `.env` at permissions 0600. Do not use the desktop app's Codex credentials or share this login with another simultaneous evaluation.

```sh
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs inter eval setup sure-2026-10-05T154418000Z --check-only

# Interactive setup privately prompts for the missing subscription references and API keys.
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs inter eval setup sure-2026-10-05T154418000Z

# Review scope and prerequisites without starting trials.
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs inter --json --dry-run eval run sure-2026-10-05T154418000Z

# After reviewing the 36-trial scope, run with interactive confirmation.
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs inter eval run sure-2026-10-05T154418000Z
```

Intermesh saves privately entered subscription references beside `eval.json` in its ignored `.env`. Exported values take precedence. Raw runs/workspace state remain private. Only a reviewed CLI-native public report bundle belongs under `reports/evaluations/`; copy its exports byte-for-byte and preserve historical reports.

## Requirement changes for the comparison

Account overview accepts the requested cash, investment and debt figures without requiring the words “net worth.” Portfolio composition accepts a complete holdings inventory or a filtered empty-account query. Income comparison accepts separate calendar-month reads or monthly grouping over a wider range. A Reimbursable tag must not be presented as proof of a received reimbursement; no particular disclaimer is required. Call budgets remain unchanged. Redundant reads and discovery effort should be reported as informational friction, not automatically treated as task failure.

When upgrading fixture v2, retain any needed private snapshot before `destroy --yes` and `setup`; `reset` restores the existing snapshot and cannot upgrade its transfer classifications. Fixture v3 refuses to reuse a v2 database. Historical reports remain unchanged; the comparison needs a new run and timestamped native export.

## Saved baseline

The first nine-trial baseline is preserved in [`reports/evaluations/sure-2026-10-05T224904031Z/`](../../../reports/evaluations/sure-2026-10-05T224904031Z/): native `results.json`, `report.html`, and seven public `traces/<trial-id>.json` files. The two trials that could not start have unavailable traces, as recorded in the results manifest. Outcome: 3 passed, 4 failed, 2 execution errors; pass rate 3/7 (42.9%), assessment coverage 7/9 (77.8%).

This run used Codex subscription authentication and the locally rebuilt Intermesh main at commit `e6c39b3cd9f0296f7131cb25de3ae7d5b7c9adb2`, because registry CLI 0.4.5 does not support that authentication configuration. The baseline originally had an API-key configuration in Git and used subscription authentication locally; the current comparison configuration selects subscriptions for Codex and Claude Code and API keys for OpenCode. The native report uses results schema 0.2.0 and trace schema 0.1.0.

The bundle was exported directly using that built CLI, then copied byte-for-byte into the repository's product/timestamp folder:

```sh
node ../intermesh/apps/cli/dist/index.js --project-dir "$PWD" --json eval results \
  --run eval-2026-10-05T224904031-bd9cc45f --export /path/to/private-export
```

Review limitations: two trials reported a shared Codex login lock; the seed pairs transfers but does not set their transaction kinds, so income/expense and transfer-filter results need care. Some failed requirements enforce exact query filters or rely on agent self-assessment. This baseline preserves those findings without changing its evidence or rerunning trials.

## Four-agent comparison evidence

The fixture-v3 comparison is preserved in [`reports/evaluations/sure-2026-10-06T111439444Z/`](../../../reports/evaluations/sure-2026-10-06T111439444Z/): CLI-native JSON/HTML and 32 declared public traces, copied byte-for-byte from `inter eval results --export`.

Run `eval-2026-10-06T111439444-59cc4f19` was cancelled after the first eight scenarios completed across all four agents. Its saved record gives no cancellation reason. Outcome: **30 passed, 2 failed, 0 execution errors, 4 not graded**; pass rate **30/32 (93.75%)**, assessment coverage **32/36 (88.9%)**. The daily-spending scenario remains unassessed for all four agents in this report; its four traces are unavailable. Completion trials are recorded separately rather than changing this historical bundle.

| Agent/model               | Assessed | Passed | Failed |
| ------------------------- | -------: | -----: | -----: |
| Codex / Luna              |        8 |      8 |      0 |
| Claude Code / Haiku       |        8 |      7 |      1 |
| OpenCode / DeepSeek Flash |        8 |      8 |      0 |
| OpenCode / Luna           |        8 |      7 |      1 |

Independent trace review confirmed that Claude's recurring-items trial discovered schemas but did not call Sure MCP, then asked whether Sure was configured. OpenCode/Luna's income trial passed the deterministic requirements but failed its answer-grounding self-assessment. Its answer correctly separated consumption from investment allocation and gave the larger statement expense total, but omitted the negative statement net income. That verdict warrants interpretation alongside the trace; self-assessment is not independent verification of task correctness.

### Completion of the daily-spending scenario

The remaining four cells were executed once in three new runs after resetting fixture v3. Each completed and passed. CLI `eval results --export` produced the following native JSON/HTML bundles and all four declared public traces; every copied file was checked byte-for-byte against its native source and reviewed for configured credentials.

| Bundle                                                                                   | Agent/model                        | Passed/assessed | Public traces |
| ---------------------------------------------------------------------------------------- | ---------------------------------- | --------------: | ------------: |
| [`sure-2026-10-06T123547403Z`](../../../reports/evaluations/sure-2026-10-06T123547403Z/) | OpenCode / DeepSeek Flash and Luna |             2/2 |             2 |
| [`sure-2026-10-06T123832732Z`](../../../reports/evaluations/sure-2026-10-06T123832732Z/) | Claude Code / Haiku                |             1/1 |             1 |
| [`sure-2026-10-06T124057670Z`](../../../reports/evaluations/sure-2026-10-06T124057670Z/) | Codex / Luna                       |             1/1 |             1 |

Across the 32 original assessments and four completion assessments, **34 of 36 scenario/model cells passed (94.4%), all 36 were assessed, and none had an execution error**. This is a summary across separate reports, not the cancelled run's native score or coverage. Codex/Luna and OpenCode/DeepSeek each passed 9/9; Claude/Haiku and OpenCode/Luna each passed 8/9. The two failures are described above. Codex completion waited for an unrelated evaluation to release the dedicated login's file lock; no unrelated process was stopped.

## Troubleshooting

- Docker unavailable: start your Docker engine and check the selected context before running setup.
- Port conflict: stop the conflicting service or consistently update the Compose host port, `APP_URL`/`APP_DOMAIN`, and `eval.json` endpoint.
- Docker disk full: allocate more Docker disk space or use a dedicated Colima profile. The scripts never prune unrelated images/volumes or repair the Docker filesystem.
- Failed initial seed: its database transaction rolls back. Retry setup after fixing the error. If the database was committed but baseline capture failed, destroy this disposable stack and set it up again instead of capturing possibly changed data.
- MCP 401: use the helper so the token matches the instance, and rerun check. Do not substitute a Sure web API key; MCP uses bearer auth.
- Docker-to-host MCP connection failure: keep the UI working locally, inspect the runtime's host routing, then rerun Intermesh setup. Readiness must confirm authenticated discovery, not just an HTTP health check.
