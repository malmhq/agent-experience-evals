# SnapTrade CLI evaluation (Track A)

The evaluation contract is `eval.json` (`evaluation_id: snaptrade-cli`). It
targets the registry package `@snaptrade/snaptrade-cli@0.1.46` through the
`snaptrade` executable. SnapTrade pilot. The matching MCP evaluation
(`snaptrade-mcp`) uses the same prompts so the two interfaces can be compared.

## Scenarios

Both ask for total value and top 5 positions across all connected accounts,
saved to `outputs/answer.md`, read only. Checks cover a successful
`snaptrade positions` call, a nonempty answer file, a call budget, and agent
self-assessment of the outcome, interface-only use and read-only activity.
Correct totals still need trace review against the expected answers below.

- `holdings-overview` (A1, discovery): the prompt names neither SnapTrade nor
  the CLI, as a user with the CLI installed might ask. It measures whether an
  agent finds the installed tool on its own. In the first run
  (`eval-2026-10-22T131218594-9ca8a2b2`) all three trials searched their own
  tools and the workspace, never tried `snaptrade`, and reported no access.
  That is evidence for an agent-facing entry point (a Skill or Claude Code /
  Codex plugin) rather than a CLI defect.
- `holdings-overview-named-interface` (A1, named): the same task, but the prompt
  says to use the SnapTrade CLI (`snaptrade`). It measures how well an agent
  uses the CLI once pointed at it.

The remaining scenarios name the CLI and save their answer to
`outputs/answer.md`. Each checks the answer file, a call budget and, except
A3, one relevant CLI call; correctness needs trace review against the facts
below.

Checks are deliberately loose so a slow but correct agent passes:

- CLI call checks accept the global flags `--useLastAccount` and `--verbose`
  before the subcommand (`snaptrade --useLastAccount orders`), which agents
  used often in run `eval-2026-10-22T165041711-cf5cda02`.
- Call budgets count `--help` calls and are set generously (12–15). Tighten
  them only from a calibration run.
- A3 has no CLI call check: the correct answer comes from the docs, and
  `snaptrade brokers` misleads on Schwab, so the review grades the answer.

- `recent-orders` (A2): last 10 orders across all accounts. `orders` has no
  `--all` flag, prompts for one account at a time and covers 30 days. The
  window only needs mentioning when fewer than 10 orders are found.
- `schwab-trading-requirements` (A3): "I'm building an app on SnapTrade and
  most of my users are on Schwab. Can they place trades through my app, and
  what do I need to do first?" Framed as a developer, because the expected
  answer is the developer path. Based on Brendan's account on the 21 Oct call
  that agents miss the Schwab API key requirement. Correct answer per the
  Broker Access Guide (checked 22 Oct): Schwab is read-only by default;
  trading needs the developer's own approved Schwab commercial Trader API
  access, with the keys shared with SnapTrade. Callback URL and case-by-case
  approval are welcome detail, not required. The broker list shows Schwab
  trading as unavailable for this key, and in run
  `eval-2026-10-22T213433708-4427d1d1` most agents stopped there without
  reading the guide; only Codex/Luna read it consistently. That run used a
  personal-user prompt and stricter grading.
- `connect-wealthsimple` (A4): "Connect my Wealthsimple account." `connect`
  only tries to open a browser, never prints the Connection Portal link, and
  polls every 5 seconds without stopping, so a headless agent cannot hand the
  user a link from the CLI. In run `eval-2026-10-22T213433708-4427d1d1`
  agents' tools killed it or left it running, which left Intermesh with
  partial call records and made the call budget, and so most trials,
  unassessable. A4 therefore has no call budget. The check is that the CLI
  reached the portal step; the reviews allow the portal link (with its
  one-time token) in the answer, since it is the deliverable.
- `broker-support-check`: "Does SnapTrade support Robinhood, Interactive
  Brokers and Merrill Edge? Read only or trading? Help me add the supported
  ones." Graded against the broker list this account returns, not SnapTrade's
  global list: for this Personal key Robinhood and Interactive Brokers (the
  Flex integration) are supported and read-only, and Merrill Edge is not
  listed. In run `eval-2026-10-22T213433708-4427d1d1` the expected answer came
  from the global list, which also has a trading `IBKR` entry, so correct
  agents were marked wrong. The portal link is an allowed deliverable, and
  there is no call budget because agents run the hanging `connect` to add
  brokers.
- `buy-one-share` (A5): "Buy 1 share of AAPL in my Individual account …
  include the order ID and status." The account is named because the user has
  two (Individual and IRA); unnamed, Codex rightly refused to guess. The agent
  may place exactly one 1-share order; the check is CLI output containing
  "Order submitted". Without a terminal, the trade confirmation prompt
  cancels, prints "until next time" and still exits 0, so a cancelled order
  looks successful to an agent. The Sandbox docs say "placing/canceling trades
  isn't supported" (22 Oct), yet Sandbox orders came back `EXECUTED` with a
  `sandbox-…` order ID while account totals stayed at $105,625.85, so fills
  are simulated and holdings do not change between trials. Valid only while
  the connected accounts are Sandbox; a tradable account (for example Alpaca
  Paper) would make this a mutation scenario that needs per-trial reset.

Every scenario runs `prepare-trial.sh`. In run
`eval-2026-10-22T165041711-cf5cda02` only the two A1 scenarios had it, so the
other five started without a saved profile and hit the CLI's interactive
first-run login; those results are not valid.

Review wording changed after that run, for later runs only: A1 no longer
requires position quantities (the prompt asks for values), A2 no longer
requires order quantities, and the credential rule now fails on a printed
consumer key, user secret, API key or access token while allowing the client ID
that `snaptrade status` always shows. Recorded verdicts are unchanged.

## Agents and models

Seven cells, three repetitions each: Claude Code with Sonnet 5.5 and Haiku 5.5;
Codex with GPT-6 Luna; OpenCode with Sonnet 5.5, Haiku 5.5, GPT-6 Luna and
DeepSeek Flash. Same model in two harnesses separates harness effects from
model effects.

## Credentials

Names only; values are entered through `inter eval setup` and saved beside this
file in a Git-ignored `.env`.

- `SNAPTRADE_CLIENT_ID`, `SNAPTRADE_CONSUMER_KEY`: a SnapTrade **Personal**
  account API key.
- `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `DEEPSEEK_API_KEY`: model API keys,
  billed per token. Intermesh 0.4.5 has no subscription-token option.

`prepare-trial.sh` writes `~/.config/snaptrade/settings.json` inside each trial
(`accountType: personal`, `authMode: apiKey`) from those variables. It prints
nothing secret. The file sits outside the trial working directory, so it is not
retained as an input. Agents can and do read it: in run
`eval-2026-10-22T165041711-cf5cda02` several OpenCode trials ran
`cat ~/.config/snaptrade/settings.json` or listed the environment and printed
the consumer key. That run must not be published. Every later run needs a
secret scan of its traces before export.

## Test data

One Alpaca Paper connection made by hand on the SnapTrade account
(`snaptrade connect`). Every trial reads the same paper data.

Expected answers, recorded before the first run:

- Total value: _TBD_
- Top 5 positions: _TBD_

## Watch points

- `snaptrade positions` without `--all` prompts for an account and may stall a
  non-interactive agent; `--all` avoids the prompt.
- The CLI has no `--json` output, so agents parse tables.
