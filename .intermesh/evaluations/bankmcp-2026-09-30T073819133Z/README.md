# BankMCP evaluation

This is one read-only batch: 10 scenarios, three agents, one attempt each (30 trials), at concurrency 3. BankMCP is pinned to Git commit `f28fac6effb32f16d63b8764f08740efb93976c9`. The published `bank` skill is staged for Claude Code, Codex, and OpenCode. The completed run is saved in [the report](../../../reports/evaluations/bankmcp-2026-09-30T073819133Z/report.html): 17 passed, 12 failed, and one was unassessable.

`fixture/build.mjs` generates six synthetic accounts and 589 transactions dated October 2025 through September 2026. `fixture/answer-key.json` records balances and known answers for review. Run `node fixture/build.mjs --check` to verify the saved fixture. The fixture is not copied into trial workspaces.

The live Enable Banking Mock ASPSP consent includes only the six intended accounts: Everyday (€5,200), Savings (€12,000), Joint (€3,500), Mortgage (−€160,000), Credit Card (−€850), and Second Card (−€420). The older sandbox accounts still exist in the control panel but are excluded from this consent and from the local evaluation state. All 589 transaction IDs and six booked balances were checked through BankMCP against the saved fixture. The Everyday account has 356 transactions, so full-year retrieval needs `max_pages` above the default 10 or continuation calls.

The Mock ASPSP bulk importer rejects loan accounts. `fixture/mock-aspsp-upload.json` contains the five importable accounts; add the Mortgage account through the control panel with a booked balance of −€160,000, then select exactly these six accounts during consent. `fixture/mock-aspsp.json` remains the complete reference fixture.

`EB_APP_ID`, `EB_PRIVATE_KEY`, and `BANKMCP_EVAL_STATE_B64` are read from the ignored, mode-0600 `.env` file. The state value is the base64 encoding of the local `bank.json` consent state. Do not commit these values or model keys. `setup-bankmcp.sh` writes the state into each trial's own data directory without printing it.

The completed run used an isolated local build of Intermesh with direct model connections and a Node 24 evaluation image. It did not use the model proxy in the published `@malmhq/intermesh-cli@0.4.2` package. The repository pin validates this config, but it does not yet reproduce the run's model routing or Node 24 runtime. A released CLI with those changes is needed to rerun it from this repo alone.

Before rerunning, recheck the live accounts and consent. From the repository root, run `inter eval setup bankmcp-2026-09-30T073819133Z --check-only`, `inter eval setup bankmcp-2026-09-30T073819133Z`, and `inter --dry-run eval run bankmcp-2026-09-30T073819133Z`. These checks do not test model-provider availability or grade the financial answers.

## Historical local runner setup

The following instructions were recorded before the completed run:

The candidate uses an isolated local copy of pinned `@malmhq/intermesh-cli@0.4.2` at `/Users/ducngo/.intermesh/runtime/bankmcp-runner-0.4.2/dist/index.js`. Its only change is `FROM node:24-bookworm-slim` instead of Node 22 in `dist/eval-runtime/preparation/runtime/coding-agents.Dockerfile`. The shared Intermesh CLI and other evaluations are untouched. This unpublished local exception must be recreated on another machine; the repository pin alone still builds a Node 22 image.

From the repository root, use `node /Users/ducngo/.intermesh/runtime/bankmcp-runner-0.4.2/dist/index.js --project-dir .` for BankMCP commands. Before running, recheck live accounts and consent, then run `eval setup bankmcp-2026-09-30T073819133Z --check-only`, `eval setup bankmcp-2026-09-30T073819133Z`, and `--json --dry-run eval run bankmcp-2026-09-30T073819133Z`. These setup checks do not test model-provider balance or grade the financial answers. No trials from this 30-trial batch have been started.
