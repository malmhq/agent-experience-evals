# BankMCP evaluation setup

This is one read-only batch: eight scenarios, three agents, three attempts each (72 trials). BankMCP is pinned to Git commit `f28fac6effb32f16d63b8764f08740efb93976c9`. The published `bank` skill is staged for all three agents. The synthetic fixture in `fixture/` records the expected balances and 140 transaction IDs; it is not copied into trial workspaces.

The live Enable Banking Mock ASPSP has Everyday (€5,200), Savings (€12,000), Mortgage (−€160,000), and Credit Card (−€850). Each trial needs the same authorized four-account consent state. `EB_APP_ID`, `EB_PRIVATE_KEY`, and `BANKMCP_EVAL_STATE_B64` are environment references; the latter is the base64 encoding of the local BankMCP `bank.json` consent state. Keep these values and all model keys out of Git. The setup script writes the state into each trial's own data directory without printing it.

The saved fixture is a known-answer record. The loan and card accounts were added through the Mock ASPSP UI after a bulk import rejected the loan account, so a fresh one-step import of this four-account JSON is not yet proven. Recheck live balances and transaction IDs before a new run.

Candidate preparation is currently blocked by the pinned Intermesh CLI's Node 22 evaluation image: BankMCP requires Node 24. The configuration and repository checks pass, but `inter eval setup bankmcp` fails at MCP startup until the evaluation runtime uses Node 24. No trials have been started.
