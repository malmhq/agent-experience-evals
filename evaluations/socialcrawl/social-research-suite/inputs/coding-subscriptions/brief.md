# Codex versus Claude Code: subscription value

Window: 2026-09-01 through 2026-10-04.

You are advising a developer who can pay for only one coding-assistant subscription. Investigate whether recent user reports support choosing Codex or Claude Code, including claims that Codex subscriptions are a scam. This is social evidence research, not a coding-performance test.

## Research checkpoints

1. Compare reported coding usefulness, reliability, limits, billing clarity and support; distinguish these dimensions rather than naming a universal winner.
2. Look in both Codex and Claude communities. Preserve the plan tier, model and workload when stated; unknown tiers must remain unknown. Do not compare an entry plan against a high-tier plan as if equivalent.
3. Separate firsthand experiences, switching intentions, reported switches, jokes and unsupported allegations. Follow replies and later corrections where retrievable.
4. Give a conditional recommendation with evidence supporting and challenging it. Social complaints alone cannot establish fraud, actual churn rates or objective coding superiority.

## Starting leads

- https://www.reddit.com/r/codex/
- https://www.reddit.com/r/ClaudeCode/
- https://www.reddit.com/r/ClaudeCode/comments/1wf9uuf/wth_is_going_on_with_claude_usage_limits/
- https://www.reddit.com/r/ClaudeCode/comments/1whrr18/limits_are_fixed/

## Shared research rules

Cutoff: 2026-10-04 23:59:59 UTC. Use only content published within this case's window; later replies cannot establish opinions at the cutoff. Retrieval timestamps may be later. Unknown publication dates must be marked unknown.

The starting URLs are discovery leads, not verified facts or a mandatory route. Resolve invalid handles or missing posts through the assigned MCP. Do not invent a replacement record. Official websites/news articles may be mentioned as unavailable context, but this task evaluates social posts, comments and video transcripts. No Google Maps/Tripadvisor coverage is assumed.

Aim for 6-10 relevant root posts/videos across at least two supported social platforms, with a bounded sample of up to 20 relevant comments/replies per root. Use cursors when needed to reach that sample; stop at the sample or call budget rather than exhausting a whole account. These are sampling targets, not a requirement to fabricate records. Record unmet targets and how they limit the conclusion. Resolve duplicate URLs/IDs; reposts are not independent accounts. Quote supporting and challenging evidence. No sentiment percentage for an entire population; any sample calculation must state numerator, denominator and selection method.

Retrieve at least one anchor record with its comments or transcript when available. If a feature or platform is unavailable, try a valid alternative through the same MCP and document the coverage gap. Do not invent tool names or claim a private/deleted item has no reactions. No social login cookies or personal accounts are required. Use only public content. Do not publish, send messages, follow accounts, create monitors or purchase anything.

## Deliverables

Write exactly these workspace-relative paths (create the folder if needed):

- output/memo.md: concise answer, dated findings, counter-evidence, limits, recommendation if applicable, and an interface-friction section identifying tools/calls, symptom, recovery and outcome. Separate an API error from an agent mistake or a missing capability. Do not assign extra tokens/time to a problem without measurement.
- output/evidence.csv: evidence_id,claim_id,source_url,platform,record_id,record_type,published_at,retrieved_at,author_public_handle,short_passage,stance,independence_group. Use proper CSV quoting. Preserve exact source-language excerpts in short_passage (normally <=25 words). Use ellipses only to omit words without changing meaning. Put paraphrases and clearly labelled translations in the memo, not in short_passage. Do not copy whole posts. Link each material factual claim in the memo to evidence IDs. Use supporting,challenging,context or unresolved for stance; distinguish allegations from verified statements in the memo.
- output/collection.json: per retrieval, source URL/ID, platform, tool name, available date/model/tier fields, requested sampling limits, records collected, pagination cursors followed, truncation or missing-field notes, duplicate groups and unavailable-source status. Do not store keys or private personal information. This describes your evidence collection, not a fabricated full API log.

The three files must be nonempty even when evidence is insufficient; explain the gap honestly. File existence alone does not prove research success.
