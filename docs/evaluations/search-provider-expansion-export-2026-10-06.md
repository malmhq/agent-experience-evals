# Search-provider expansion export

Exported on 6 October 2026. These are the latest retained outcomes for six providers, seven scenarios and three coding agents per provider. You.com is excluded. Earlier Tavily, Exa, Linkup and Parallel bundles remain unchanged.

## Saved outcomes and trace coverage

| Provider  | Passed | Failed | Unassessable | Execution errors | Public traces | Size-limited traces | Source run                           |
| --------- | -----: | -----: | -----------: | ---------------: | ------------: | ------------------: | ------------------------------------ |
| Brave     |     14 |      7 |            0 |                0 |         21/21 |                  13 | `eval-2026-10-05T190221691-e5030db5` |
| Octen     |     18 |      3 |            0 |                0 |         21/21 |                  21 | `eval-2026-10-05T190221731-44220256` |
| Firecrawl |     16 |      5 |            0 |                0 |         21/21 |                  21 | `eval-2026-10-05T122734869-58b7697d` |
| Nimble    |     13 |      8 |            0 |                0 |         21/21 |                  20 | `eval-2026-10-05T122731803-01659205` |
| Keenable  |     19 |      1 |            1 |                0 |         21/21 |                  20 | `eval-2026-10-05T122731794-52e55501` |
| Tinyfish  |     16 |      5 |            0 |                0 |         21/21 |                  20 | `eval-2026-10-05T122731796-f360f9e9` |

## Export recovery and verification

These runs were recorded with Intermesh CLI 0.4.3; current remote main pins 0.4.5. The current CLI rejects the historical run-record schema, so the original runtime records were preserved. A fresh native export attempt exhausted its 512 MB heap during public trace generation. These bundles are recovered exports using a contained copy of that pinned CLI. The installed package and repository runtime were not changed.

The temporary adapter repairs sensitive-key traversal, trims command labels and serializes existing timestamps in UTC. It retains credential redaction and public trace size limits. It does not change grading, trial selections or assessments. No agents were rerun for this export.

Verified all 126 retained executions against their saved trial records. Every exported automated verdict and review verdict matches the latest saved assessment. Every available trace exists and matches its evaluation, run, trial and scenario identity. A contained identity adapter moves only `run.subject.company` and `run.subject.product` into `run.company` with nested `product`, as required by current repository validation. No other JSON fields change. HTML and trace bytes remain identical to the recovered 0.4.3 exports. The delivered HTML, JSON and trace bytes match these adapted bundles by SHA-256. An inventory of these hashes and recovery logs is retained privately. The public bundle contract does not provide a trace hash field.

All 126 traces are available; 115 contain size-limited transcripts. Trace coverage therefore does not mean every transcript is complete. The public bundles were scanned against 29 saved credential values, with no matches. Raw evidence, credentials and temporary recovery tools are excluded from this PR.

## Interpretation

Brave and Octen use their corrected runs. Search success accepts any allowed search route; agents are not required to call every tool or extract pages separately when search already supplies supporting passages. Their authored contracts include this correction. The other four providers retain their latest completed runs and retries.

Outcomes combine deterministic checks and agent self-reviews; they are not an independent factual audit or a definitive provider ranking. Keenable retains one unassessable trial. A recorded Nimble pass used prohibited research delegation, so it should not be treated as valid evidence of single-agent search performance. Its saved outcome is preserved rather than silently changed during export.
