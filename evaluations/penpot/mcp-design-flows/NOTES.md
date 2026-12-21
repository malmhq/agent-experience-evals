# Penpot vs Figma MCP: running notes

Working notes for the Penpot and Figma agent-experience comparison. Findings
here are raw observations to cite in the final report. Nothing here edits or
regrades recorded results.

## Finding 1: Penpot's "remote" MCP needs an open, awake browser tab

**Severity: high for agent use.**

Penpot's hosted MCP endpoint (`https://design.penpot.app/mcp/stream`) is a
relay. Tools that touch a file (`execute_code`, `export_shape`) are forwarded to
the Penpot MCP plugin running inside a browser tab that has the file open and is
connected (File → MCP Server → Connect). If the tab is closed, disconnected or
suspended, the agent cannot do any work.

Why it matters: an MCP server is meant to be usable by an agent on its own. Here
a human has to keep a browser session open, focused and awake for the whole
agent run. That rules out unattended, scheduled and CI use, and makes a long
task fragile.

Figma contrast (to confirm in the manual Figma run): Figma's docs say its
remote MCP server works without the desktop app, and its tool listing and
`whoami` worked with only a token and no editor open. Whether `use_figma`
executes fully with no editor open is not yet confirmed by our own run.

### Evidence

- **Observed failure.** During the first baseline trial the agent received, from
  Penpot's server: "The Penpot plugin tab appears to be suspended by the browser
  (no heartbeat for 56s). Please click/focus the Penpot tab to wake it, then
  retry." The agent made two `execute_code` attempts, built nothing and stopped
  after about 30 seconds. A probe a few minutes earlier had succeeded in
  0.2 seconds, so the tab had gone to sleep in between.
- **Server's own overview** (`high_level_overview` tool): "As a precondition,
  the user must connect the Penpot design project to the MCP server using the
  Penpot MCP Plugin."
- **Penpot help page** (`help.penpot.app/mcp`): setup includes opening a file
  and choosing File → MCP Server → Connect; "Browsers may suspend or unload the
  Penpot tab, which pauses MCP"; MCP can be active in only one tab at a time and
  acts on the currently focused page.
- **Penpot MCP README:** "A browser tab with Penpot and the plugin open is
  required." It also warns the tab must stay active or the server rejects tasks.

## Finding 2: Setup docs hide the browser requirement

The account page where the key is created (Your account → Integrations → MCP
Server) says the MCP Server "enables MCP clients to interact directly with
Penpot design files." It shows a ready-to-copy URL and says nothing about the
plugin or an open tab. The plugin step lives in the file editor menu. A user who
configures an agent from the Integrations page alone gets a server that lists
tools but fails when they are used.

## Finding 3: Errors are returned as successful results

When the tab is suspended, Penpot returns the failure as normal tool output
("Tool execution failed: Error: ...") rather than as an MCP error. Clients and
graders that trust the success flag treat it as a success. Our own
`canvas-code-executed` check passed on the error text in the first run, so it
now also requires `"result"` in the output.

## Other observations so far

| Topic                | Penpot                                                                              | Figma                                                                           |
| -------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Tools exposed        | 4 (`execute_code`, `high_level_overview`, `penpot_api_info`, `export_shape`)        | 44                                                                              |
| Auth for agents      | Static key in the URL query (`?userToken=`); needs a proxy to keep it out of config | OAuth only; dynamic client registration returns 403 for non-allowlisted clients |
| Official skills      | None found. Only community skills (`ar27111994/penpot-mcp`, awesome-copilot)        | Official skills shipped (`figma-use`, `figma-generate-design`, ...)             |
| Upfront context cost | `high_level_overview` returns about 33,000 characters that agents are told to read  | Not yet measured                                                                |
| Concurrency          | One active session per account; one tab owns the MCP                                | Not yet measured                                                                |
| Status               | MCP marked Beta in account settings; key has no expiry                              | Write-to-canvas free during beta; needs a Full seat                             |

## Harness notes (not product findings)

- The pinned Intermesh CLI (0.4.6) cannot run OAuth, so Figma's remote MCP
  cannot be driven through it without an allowlisted client.
- Claude subscription tokens were rejected for this organization
  (`oauth_not_allowed_for_organization`); the Sonnet baseline uses an API key.
- `inter eval run` accepts one scenario per new run; further scenarios need
  `--append` on the saved run.
