# Sure MCP: synthetic household

A reproducible local Sure instance and an eight-scenario, read-only Intermesh evaluation. The application uses Sure **v0.7.6-alpha.2**, the `latest` image checked on **2026-10-05**, at commit [`3832d6c42c7cf0c9258466d14584f07356e225ca`](https://github.com/we-promise/sure/tree/3832d6c42c7cf0c9258466d14584f07356e225ca). `compose.yaml` pins its published multi-platform image digest and the PostgreSQL/Redis image digests. Ruby and Rails run inside that image; no host Ruby installation or separate Sure checkout is required.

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

When upgrading from the earlier image in this PR, run `local.mjs destroy --yes` followed by `local.mjs setup` using the paths below. This recreates the disposable sample database and its baseline for the new application version. The digest captures the current `latest` image; future pulls of this repository continue to use this exact build.

Open **http://localhost:3040**. The upstream synthetic demo login is `user@example.com` / `Password1!`; its partner account is `partner_user@example.com` with the same demo password. These are public demo credentials for this local-only instance, not personal accounts. The MCP token acts as the primary demo user, whose preview tools are enabled.

The web port binds to `127.0.0.1`. PostgreSQL and Redis publish no host ports. No real bank connection, mail provider, model provider, or market-data credential is configured in the application. Background workers are omitted: the seed materializes balances synchronously, while queued jobs are not processed. This setup evaluates MCP against a stable dataset, not live bank sync or asynchronous document processing.

## What is seeded

`seed.rb` wraps Sure's built-in `Demo::Generator` plus a small set of additional fixtures in one database transaction. The seed materializes balances and holdings directly: generated transfers are already paired, so provider imports and transfer auto-matching are skipped during fixture creation. The running Sure application is unmodified. Random seed **42** and reference date **2026-10-05** make amounts and historical periods reproducible. Fresh reseeds generate new record UUIDs; reset restores the original UUIDs. Current-date metadata continues to use the application's actual clock. Use the explicit historical dates in the scenarios; recurring schedules can become overdue as time passes.

| Area              | Sample coverage                                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Bank and cash     | USD checking/savings, EUR checking, Apple Cash wallets, manual Cash Wallet                                                   |
| Credit cards      | Amex Gold, Chase Sapphire, Apple Card, purchases and paired payments                                                         |
| Investments       | Brokerage, retirement, HSA and GBP ISA accounts; VTI/VXUS/BND trades and holdings; empty investment account                  |
| Other assets/debt | Property, vehicles, USDC account, mortgage, auto/student loans, line of credit                                               |
| Reporting         | Multi-year history, USD/EUR/GBP conversion, categorized spending, October budget and savings goals                           |
| Added edge cases  | $24.50 cash groceries, $8 cash coffee, $100 checking-to-wallet transfer, $42.75 card refund, $125 dinner tagged Reimbursable |
| Recurring items   | Active Netflix/electricity/salary, inactive gym, electricity range $65–$110                                                  |

Prices are synthetic fixed daily marks (VTI $200, VXUS $60, BND $80), and FX is synthetic (EUR $1.10, GBP $1.30). They support deterministic valuation/currency checks and must not be treated as historical market prices or investment performance. The recurring entries are sample schedules, not proof of settled payments. Preview tools are discoverable, but Statement Vault uploads/documents are not seeded or evaluated in this initial suite.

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

`eval.json` is the sole authored evaluation contract. It connects to `http://host.docker.internal:3040/mcp` with bearer authentication. It schedules **8 scenarios × 1 Codex / gpt-6-luna × 1 repetition = 8 trials**, sequentially:

1. Account inventory, classification and currencies.
2. Cash purchases versus wallet funding.
3. Card refund and reimbursable dinner discovery.
4. Brokerage holdings and an empty portfolio.
5. September income/expenses compared with August.
6. October budget tracking with partial-month caveats.
7. Active/inactive recurring items and expected payment dates.
8. Internal transfer accounting and net worth.

Deterministic requirements check meaningful tool responses, selected date/filter inputs and interface-call budgets. They do not independently grade every conclusion. Final-answer correctness, use of MCP alone, and preservation of read-only state are explicitly labeled agent self-assessment in the debrief. Call budgets allow discovery and recovery, and do not measure unrelated tool activity or total effort. Sure's bearer token still exposes write tools; read-only prompts and review expectations are not permission enforcement.

## Prepare and preview with the pinned CLI

Use the helper so Intermesh receives the generated `SURE_MCP_TOKEN`. Do not paste tokens into chat, `eval.json`, or command arguments. `OPENAI_API_KEY` is the only external credential; provider calls receive synthetic financial tool responses and can incur charges.

```sh
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs inter eval setup sure-2026-10-05T154418000Z --check-only

# Interactive setup privately prompts for any missing provider key.
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs inter eval setup sure-2026-10-05T154418000Z

# Review scope and prerequisites without starting trials.
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs inter --json --dry-run eval run sure-2026-10-05T154418000Z

# After reviewing the eight-trial scope, run with interactive confirmation.
node .intermesh/evaluations/sure-2026-10-05T154418000Z/scripts/local.mjs inter eval run sure-2026-10-05T154418000Z
```

Intermesh saves any privately entered provider key beside `eval.json` in its ignored `.env`. Exported values take precedence. Raw runs/workspace state remain private. Only a reviewed CLI-native public report bundle belongs under `reports/evaluations/`; copy its exports byte-for-byte and preserve historical reports.

## Troubleshooting

- Docker unavailable: start your Docker engine and check the selected context before running setup.
- Port conflict: stop the conflicting service or consistently update the Compose host port, `APP_URL`/`APP_DOMAIN`, and `eval.json` endpoint.
- Docker disk full: allocate more Docker disk space or use a dedicated Colima profile. The scripts never prune unrelated images/volumes or repair the Docker filesystem.
- Failed initial seed: its database transaction rolls back. Retry setup after fixing the error. If the database was committed but baseline capture failed, destroy this disposable stack and set it up again instead of capturing possibly changed data.
- MCP 401: use the helper so the token matches the instance, and rerun check. Do not substitute a Sure web API key; MCP uses bearer auth.
- Docker-to-host MCP connection failure: keep the UI working locally, inspect the runtime's host routing, then rerun Intermesh setup. Readiness must confirm authenticated discovery, not just an HTTP health check.
