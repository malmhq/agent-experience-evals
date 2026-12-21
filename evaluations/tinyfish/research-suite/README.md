# TinyFish research evaluation

21 planned trials: seven shared research workflows × three clients × one attempt. Concurrency 2 for this provider. Preparing seven providers does not authorize starting 14 simultaneous trials. No trials have been launched.

## Interface and scope

Candidate: `https://agent.tinyfish.ai/mcp (hosted, deployment revision unavailable)`.

Official MCP plus search/fetch Skills. Agent/browser/research/monitor/wallet writes are excluded. CLI 0.47.2 requires Node 24, so it is not installed in the Node 22 runner. Hosted MCP deployment is mutable.

Allowed surface: search and fetch_content.

Official Skills pins:

- `tinyfish-io/tinyfish-cookbook@292ee62a97cb7f6e8aaa005ebeddd5857bfd1fdb`

## Comparison contract

Briefs, dates, output paths, review expectations and call ceilings retain the corrected October 4 Exa suite. Cutoff is October 3, 2026; news window stays September 26–October 2, 2026. These are historical comparisons, not a request to refresh the task dates. Client models remain GPT-6-Luna, Haiku 4.5 and DeepSeek V4 Pro. Registry Intermesh 0.4.3 pins Claude Code 2.1.283, Codex 0.153.4 and OpenCode 1.18.30. These versions were verified in the prepared Firecrawl image; they are not claimed to be today’s latest releases. `ENABLE_TOOL_SEARCH=true` is supplied to trial containers; actual use still needs trial evidence. This differs from the original locally patched runner.

Deterministic checks establish successful interface calls, nonempty files and call ceilings. Broader answer checks are agent self-reviews, not independent factual verification. For Brave/Octen, alternate search routes are reviewed rather than forcing one MCP tool name. API costs require billing measurements; tokens and task duration come from saved execution metrics.

## Prepare

From the repository root:

```sh
rtk pnpm exec inter --project-dir . eval setup tinyfish-2026-10-05T104800000Z --check-only
rtk pnpm exec inter --project-dir . eval setup tinyfish-2026-10-05T104800000Z
rtk pnpm exec inter --project-dir . --json --dry-run eval run tinyfish-2026-10-05T104800000Z
```

Normal setup privately prompts for missing keys. Matching existing model keys have been copied into ignored `.env` with mode 0600. Provider credentials, authentication, balance, endpoint tool discovery and trial script execution remain unverified until preparation succeeds. The remote tools may change despite a fixed URL. No OAuth login is assumed.
