# Search comparison refresh — October 12, 2026

31 cells refreshed: Keenable 21, Tavily 2, Parallel 3, Firecrawl 1, TinyFish 2 and Nimble 2. The other 179 cells retain their evidence and metrics. All completed selected outcomes are retained, including failures. Readiness and extraction probes are excluded.

Four approved independent review corrections change derived outcomes only. Native findings, reviews and trace bytes are unchanged. Each derived provider report declares its source run and trial IDs. Historical report folders remain unchanged.

Models, frozen briefs and supplied Skills are unchanged. October 12 Codex/Claude attempts use subscription authentication and recorded client versions differ. These are refreshed attempts against live providers, not a controlled latency experiment.

Costs now combine selected model usage valued at API rates with a fixed search baseline from the October 6 benchmark. The search baseline is matched by provider, workflow and client, and carries separate source run/trial IDs. It is not a newly collected search bill for the refreshed attempts. Subscription cash payments are separate. All 24 Codex/Claude API-cost calculations reconcile with saved task usage, including cache reads and Claude one-hour cache writes. All 210 combined cost rows have both components.

See [selection.json](selection.json) for exact replacements, previous outcomes and metrics, source identities and correction reasons.

## Selected outcomes and whole-task time

| Provider  | Previous passed / 21 | Updated passed / 21 | Previous mean minutes | Updated mean minutes |
| --------- | -------------------: | ------------------: | --------------------: | -------------------: |
| Tavily    |                   17 |                  16 |                   8.6 |                  7.0 |
| Parallel  |                   20 |                  20 |                   7.7 |                  6.6 |
| Firecrawl |                   18 |                  18 |                  12.6 |                 12.2 |
| Keenable  |                   19 |                  16 |                  13.5 |                  5.4 |
| TinyFish  |                   16 |                  17 |                   9.0 |                  7.6 |
| Nimble    |                   15 |                  14 |                  12.8 |                 11.6 |

The refreshed set has 171 passed, 37 failed and 2 unassessable attempts. Only the 31 authorized cells were replaced; this is not a full rerun of every provider. Whole-task time includes model, client/runtime and tools, and is not pure provider latency.

## Verification

- `pnpm check` passed, including 19 tests and report/catalog validation.
- All 210 selected public trace hashes and source identities verified; all 179 unchanged cells retain outcomes and metrics.
- Refreshed rows preserve native findings, reviews, feedback and public trace bytes. Reviewed outcomes are separate derived fields.
- Blog snapshot matches comparison JSON bytes and SHA-256; its existing three snapshot/summary tests and production build passed.
- Local browser checks confirmed charts, updated summary badges, reviewed/native grade labels and trace navigation.
- `pnpm eval:validate` is blocked by an unchanged config on main: `intermesh-2026-10-05T222926000Z` uses subscription `auth`, which the pinned CLI rejects. No authored config was changed by this refresh.

Reader presentations omit batch-history notes and rerun controls. Exa and Linkup have new presentation bundles with unchanged source evidence; historical report folders are preserved.
