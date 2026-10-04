# Model-selection run debugging, October 3, 2026

All twelve trials completed and have saved assessments. Outcomes remain Tavily
2 passed/1 failed, Parallel 3 passed, Exa 2 passed/1 failed, Linkup 1 passed/2 failed.
These are configured checks and agent self-reviews, not independent accuracy scores.

## Confirmed Intermesh report defect and recovery

Linkup's runner exhausted the Node heap during report generation after execution
and grading completed. Increasing heap size did not solve the underlying issue.
Isolated replay found `createTraceValueRedactor` hanging on ordinary URL-bearing
`Write`/shell arguments containing lengthy model research text. The upstream
`@visulima/redact` key-mask function also interprets nested string values, allowing
wildcard matching over complete document text. That work grows without the
report's intended display-size bound because redaction runs before truncation.

The repair masks sensitive object keys in JSON serialization and keeps the
existing known-secret and credential-pattern string redaction. It no longer
applies sensitive-key wildcard matching to arbitrary string contents. All three
Linkup task traces now redact successfully. The one-file source repair is in
`intermesh-main-eval-runner` on `codex/fix-eval-trace-redaction`; it is uncommitted.

After verifying interrupted runner processes were stopped, stale execution locks
were preserved as backups. The built-in `eval results --run ... --refresh` recovered
Linkup's HTML/JSON without model calls or regrading. Hash checks confirmed all
1,890 saved run/assessment/trial/evidence files unchanged. Report generation is
repaired; no original execution or grading result was overwritten.

## Other run issues and attribution

| Observed issue                                                  | Attribution and consequence                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exa/Claude delegated despite single-agent scope                 | The task trace records seven Agent/Task calls (including subsequent agent work). The prompt explicitly prohibited delegation, but the official Skill promoted it. This is agent compliance and a Skill/task conflict, not an Exa search outage. Preserve the scope failure.                                                                                    |
| Exa/Claude used 56 recorded interface calls                     | The deterministic check exceeds the 45-call budget. The self-review's estimate from 259 sources is unnecessary and unreliable; source count is not call count.                                                                                                                                                                                                 |
| Exa/Claude cost files disagree                                  | Saved CSV contains per-pack quantities labelled as monthly; recommendation alternates $414 and $41.40, and describes $82.80 as exceeding $300. These are answer/arithmetic errors, not retrieval proof or a runner calculation bug.                                                                                                                            |
| Linkup/Claude cost errors                                       | Recommendation says $20,010/month is below $300. Its self-review's replacement $61.3K estimate is also wrong. At its stated Sonnet $2/$10 and Opus $4/$20 rates, the supplied six-stage hybrid workload costs $61.295/month with retries. Output is 1.38M/month, not 1.322M. Keep the failed assessment; do not use its corrective arithmetic as ground truth. |
| Tavily/Codex and Linkup/Codex missing model limits              | Recorded self-review identifies omitted context/output constraints. This is incomplete research output; it does not by itself establish unavailable provider data.                                                                                                                                                                                             |
| Linkup/Codex source attribution                                 | The recorded review identifies a FinQA size claim sourced through a third-party result but attributed to a paper it had not retrieved. This is evidence support failure.                                                                                                                                                                                       |
| Large outputs across all providers                              | Client/shell previews were clipped and full responses saved to files. Some agents reread the files; others used previews. Distinguish client display limits from provider payload truncation.                                                                                                                                                                  |
| Parallel extraction batch exceeded 20 URLs                      | A 21-URL request was rejected with an explicit limit; the agent recovered with two batches. Normal supported-limit recovery, not infrastructure failure.                                                                                                                                                                                                       |
| Linkup fetch rejected Markdown/plain-text pricing URLs          | Saved feedback reports unsupported content types and recovery through HTML/search. Relevant retrieval limitation; verify exact tool response before external bug reporting.                                                                                                                                                                                    |
| Dynamic BFCL leaderboard rows missing in Parallel/Exa retrieval | Returned methodology without candidate score rows. The records support a retrieval gap, not proof that either provider never handles rendered tables.                                                                                                                                                                                                          |
| Tavily CLI domain syntax and command discovery                  | Feedback reports a failed space-separated domain list and a command-not-found workaround using an absolute path. These need separation between CLI argument UX and the container/client PATH before attributing a provider bug.                                                                                                                                |
| Parallel balance/auth disagreement                              | Feedback reports environment auth working for search/extract while balance demanded login. Narrow authentication UX inconsistency, not a search authentication failure.                                                                                                                                                                                        |
| Linkup guessed Anthropic URL returned not-found                 | A bad/obsolete guessed path was followed by search recovery. A not-found response alone is not a product defect.                                                                                                                                                                                                                                               |
| Linkup localized Google pricing response                        | Agent reported Chinese page content and reread saved output. Source-language/retrieval friction; not an agent execution failure.                                                                                                                                                                                                                               |

No saved Harbor task or debrief execution exception was found in these twelve
trials. Search/API errors and recoveries can still occur within a completed task.
Feedback descriptions are agent-reported unless backed by an identified check or
artifact here; independent source/benchmark review remains outstanding.

## Measurement gap

HTML contains task tokens/time, and raw Harbor JSON retains measurements. The
public exported `results.json` currently omits those fields. A separate
`model-selection-run-diagnostics.json` preserves the twelve task-only measurements
for comparison. Missing search-provider charges are unknown, not zero; debrief
usage is not added to task usage because it may be cumulative.

## Limits of this repair

No paid reruns, score edits, blanket upstream Skill changes or provider changes
were made. Model recommendation factual accuracy and benchmark claims still need
independent review. The original three successful report pairs were not regenerated;
only Linkup's missing report was recovered from saved evidence.
