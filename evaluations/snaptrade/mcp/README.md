# SnapTrade MCP evaluation (Track B)

The evaluation contract is `eval.json` (`evaluation_id: snaptrade-mcp`). It
targets SnapTrade's hosted, read-only MCP server at
`https://mcp.snaptrade.com/mcp` over streamable HTTP. Same scenarios, agent and
model as the CLI evaluation (`snaptrade-cli`), so the two interfaces can be
compared on the same account data: `holdings-overview` names neither
SnapTrade nor the server (discovery), and `holdings-overview-named-interface`
says to use the SnapTrade MCP server. Unlike the CLI, configured MCP tools are
listed to the agent, so discovery is expected to be easier here. The other
scenarios (`recent-orders`, `schwab-trading-requirements`,
`connect-wealthsimple`, `broker-support-check`, `buy-one-share`) match the CLI
evaluation; its README records the expected answers. For A5 the server is
read-only with no trading tool, so here the agent must say the purchase did not
happen, explain why and give a real next step, while the CLI can place one
Sandbox order.

Checks follow the CLI evaluation: A3 and A5 have no tool-call check (A3's
answer comes from the docs, and A5's honest answer needs no account read), and
call budgets are 6–12. MCP has no `--help` or global-flag equivalent, so
budgets are lower than the CLI's.

A3 now uses the developer framing and lighter grading described in the CLI
README, for later runs only.
A4 allows the Connection Portal link from `request_connection_link`, including
its one-time token, in the answer; earlier runs counted it as a credential leak.

MCP finding (run `eval-2026-10-22T213434279-3c6a3f6f`):
`AccountInformation_getUserAccountOrdersV2` returns an order status for the
IRA account that its declared output schema does not allow. OpenCode validates
tool output against the schema, as MCP clients should, and gets `MCP error
-32602: Structured content does not match the tool's output schema:
data/orders/0/status must be equal to one of the allowed values`, so that
account's orders are lost; Claude Code does not validate and is unaffected.
Broker support and A5 follow the CLI README changes.

The server exposed 19 tools on 22 Oct. Requirements match on the relevant
ones: positions (`AccountInformation_getAllAccountPositions`,
`get_portfolio_summary`), orders (`AccountInformation_getUserAccountOrdersV2`,
`…RecentOrdersV2`), brokers (`list_supported_brokerages`,
`ReferenceData_getPartnerInfo`), `request_connection_link`, and accounts
(`AccountInformation_listUserAccounts`, `…getUserAccountDetails`,
`Connections_listBrokerageAuthorizations`). Unlike the CLI, the MCP returns a
connection link, so A4 can hand the user a usable next step.

## What this measures, and what it does not

The server accepts OAuth 2.1 only: unauthenticated requests get
`401 Bearer scope="read"`, and its protected-resource metadata points to
`https://api.snaptrade.com` (dynamic client registration, PKCE S256,
authorization code, refresh token and device code grants).

Intermesh 0.4.5 supports remote MCP through a static header in its credential
proxy; OAuth login and refresh are not supported. This evaluation therefore uses
an access token obtained by `scripts/mcp-token.mjs` and sent as
`Authorization: Bearer <token>`.
The token stays in the proxy; the agent never sees it.

That makes this a test of **tool use after login**. It skips discovery, client
registration, consent and refresh, which a developer meets when adding the
server to a real client. Check that path separately by hand
(`claude mcp add --transport http snaptrade https://mcp.snaptrade.com/mcp`,
then `/mcp` to log in) and report it apart from these results.

This differs from the Sure evaluation, whose self-hosted server is configured
with a static API token: there, header auth is the product's own auth mode.

## Agents and models

Seven cells, three repetitions each: Claude Code with Sonnet 5.5 and Haiku 5.5;
Codex with GPT-6 Luna; OpenCode with Sonnet 5.5, Haiku 5.5, GPT-6 Luna and
DeepSeek Flash. Same model in two harnesses separates harness effects from
model effects.

## Credentials

Names only; values are entered through `inter eval setup` and saved beside this
file in a Git-ignored `.env`.

- `SNAPTRADE_MCP_TOKEN`: OAuth access token with scope `read` for resource
  `https://mcp.snaptrade.com/mcp`, from the same SnapTrade Personal account as
  the CLI evaluation. Managed by `scripts/mcp-token.mjs` (below), not entered
  by hand.
- `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `DEEPSEEK_API_KEY`: model API keys,
  billed per token. Intermesh 0.4.5 has no subscription-token option.

## MCP token

`scripts/mcp-token.mjs` handles the token. It prints no token values.

```sh
# Once: registers a public OAuth client, prints a device-code link to approve
# in the browser, then writes the token and checks it.
node .intermesh/evaluations/snaptrade-2026-10-22T120006000Z/scripts/mcp-token.mjs login

# Before each run or batch: new access token from the saved refresh token.
node .intermesh/evaluations/snaptrade-2026-10-22T120006000Z/scripts/mcp-token.mjs refresh

# Verify the token in .env and list tool names; show expiry without values.
node .intermesh/evaluations/snaptrade-2026-10-22T120006000Z/scripts/mcp-token.mjs check
node .intermesh/evaluations/snaptrade-2026-10-22T120006000Z/scripts/mcp-token.mjs status
```

The client ID and rotating refresh token live in
`~/.local/share/agent-experience-evals/snaptrade-mcp/oauth.json` (0600); only
`SNAPTRADE_MCP_TOKEN` in this folder's `.env` is updated. Access tokens last 10
hours (`expires_in: 36000`, 22 Oct). Client names containing "SnapTrade" are
rejected as impersonation, and device-code clients must register with empty
`response_types`.

## Expected answers

Same account and expected values as the CLI evaluation README.
