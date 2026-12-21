# Jev vs System One adapter vs OpenAI Decisions

Window: 2026-09-01 through 2026-10-06.

Compare developer discussions and firsthand tests of TypeSafe Jev, its open-source System One LLM adapter and OpenAI Decisions API.

## Research checkpoints

1. Identify the three approaches accurately. Distinguish the open-source adapter and its underlying LLM from the hosted Jev model; do not call the adapter open-source Jev weights.
2. Compare reported accuracy, speed, cost, confidence/probabilities, integration and suitable workloads. Preserve exact models, inputs, region and test conditions when stated.
3. Find comparable tests and counterarguments; label vendor benchmarks and unmatched comparisons. Valid structured output alone does not establish factual correctness or calibrated confidence.
4. Give a conditional comparison and mark missing independent tests explicitly rather than inventing a winner.

## Discovery leads

Search the named company/product/topic and competing arguments through the assigned MCP. Leads are not an answer key. No particular post is mandatory.

Identity context only: https://typesafe.ai/blog/introducing-system-one-models-and-jev ; https://github.com/typesafe-ai/system-one-adapter-python ; https://developers.openai.com/api/docs/guides/decisions . These identify products; retrieve social discussion through the assigned MCP rather than browsing these sites.

## Shared research rules

Cutoff: 2026-10-06 23:59:59 UTC. Use only content published within this case's window; later replies cannot establish opinions at the cutoff. Retrieval timestamps may be later. Unknown publication dates must be marked unknown.

The starting URLs are discovery leads, not verified facts or a mandatory route. Resolve invalid handles or missing posts through the assigned MCP. Do not invent a replacement record. Official websites/news articles may be mentioned as unavailable context, but this task evaluates social posts, comments and video transcripts. No Google Maps/Tripadvisor coverage is assumed.

Aim for 6-10 relevant root posts/videos across at least two supported social platforms, with a bounded sample of up to 20 relevant comments/replies per root. Use cursors when needed to reach that sample; stop at the sample or call budget rather than exhausting a whole account. These are sampling targets, not a requirement to fabricate records. Record unmet targets and how they limit the conclusion. Resolve duplicate URLs/IDs; reposts are not independent accounts. Quote supporting and challenging evidence. No sentiment percentage for an entire population; any sample calculation must state numerator, denominator and selection method.

Retrieve at least one anchor record with its comments or transcript when available. If a feature or platform is unavailable, try a valid alternative through the same MCP and document the coverage gap. Do not invent tool names or claim a private/deleted item has no reactions. No social login cookies or personal accounts are required. Use only public content. Do not publish, send messages, follow accounts, create monitors or purchase anything.

## Deliverables

Write exactly these workspace-relative paths (create the folder if needed):

- output/memo.md: concise answer, dated findings, counter-evidence, limits, recommendation if applicable, and an interface-friction section identifying tools/calls, symptom, recovery and outcome. Separate an API error from an agent mistake or a missing capability. Do not assign extra tokens/time to a problem without measurement.
- output/evidence.csv: evidence_id,claim_id,source_url,platform,record_id,record_type,published_at,retrieved_at,author_public_handle,short_passage,stance,independence_group. Use proper CSV quoting. Preserve exact source-language excerpts in short_passage (normally <=25 words). Use ellipses only to omit words without changing meaning. Put paraphrases and clearly labelled translations in the memo, not in short_passage. Do not copy whole posts. Link each material factual claim in the memo to evidence IDs. Use supporting,challenging,context or unresolved for stance; distinguish allegations from verified statements in the memo.
- output/collection.json: per retrieval, source URL/ID, platform, tool name, available date/model/tier fields, requested sampling limits, records collected, pagination cursors followed, truncation or missing-field notes, duplicate groups and unavailable-source status. Do not store keys or private personal information. This describes your evidence collection, not a fabricated full API log.

The three files must be nonempty even when evidence is insufficient; explain the gap honestly. File existence alone does not prove research success.
