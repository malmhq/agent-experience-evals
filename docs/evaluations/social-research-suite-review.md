# Social MCP research: verification and launch notes

Four providers, seven workflows, three clients, one attempt: **84 planned trials**.
Concurrency remains two per provider. Only the four earlier Codex/Luna Meta-glasses
pilots have run. No additional paid trials were launched for this work.

[Comparison preview](../../reports/comparisons/social-research-suite-2026-10-06/results.html)
· [Comparison data](../../reports/comparisons/social-research-suite-2026-10-06/results.json).

## Independent verification

Native Intermesh verdicts remain unchanged. Their quality reviews are agent
self-assessments. The comparison keeps the separate offline review distinct.

`scripts/review-social-evidence.py` checks every delivered passage against retained
MCP responses, evidence IDs referenced in the memo, ledger publication windows,
duplicate IDs and source URLs found in responses. It excludes local file writes
from the source corpus and records evidence hashes. It makes no API/model calls.

Run it against an exact saved run, writing the audit outside Git:

```sh
rtk proxy python3 scripts/review-social-evidence.py \
  --run-dir "$HOME/.intermesh/evaluations/<evaluation-id>/runs/<run-id>" \
  --output "$HOME/.intermesh/launchers/social-independent-review/<run-id>.json"
```

The script uses this suite's fixed publication windows and October 4 cutoff.
Change those deliberately if authoring a later suite. An exact excerpt match
locates a response containing the record ID; the reviewer must still confirm
the precise nested record. A missing match can be a paraphrase, segmented
transcript or clipped response. It is a review flag, not proof of fabrication.
A URL missing from the response may be a valid reconstructed permalink. Ledger
dates are not automatically verified against source timestamps.

For every completed trial, the separate reviewer must:

1. Map every material factual claim to the precise returned record, author,
   passage and source URL/ID. Check quote fidelity, ellipses and translations.
2. Confirm that the cited passage supports the claim, not merely the topic.
   Social testimony establishes what someone said, not technical behavior,
   criminal guilt, population sentiment or the truth of an allegation.
3. Verify relevant publication dates against source-record fields; distinguish
   event, publication and retrieval dates. Preserve unknown dates as unknown.
4. Account for each numbered checkpoint with supporting evidence or an explicit
   unresolved gap. Distinguish topic coverage from fully evidenced conclusions.
5. Check actual roots/platforms, deduplication and bounded comment samples against
   retained calls. A remaining cursor is not a failure to exhaust a thread:
   the brief requests up to 20 relevant comments, not every comment.
6. Classify each problem as an agent error, interface behavior, collection gap,
   evaluator mismatch or unresolved cause. Record the exact call/step and recovery.
   Attribute extra calls/time only when directly measured.

The pilot review independently confirmed these selected findings:

| Provider       | Finding                                                                       | What it establishes                                                             |
| -------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ScrapeCreators | E007 changes the source wording                                               | Evidence preservation issue; the original text was returned                     |
| SociaVault     | E27–E29 omit the comment behind the indicator/privacy claim                   | Incorrect citation mapping; the underlying comment was returned                 |
| Social Fetch   | E04–E08 omit audio/microphone/battery details used in the memo                | Incomplete ledger; those details exist in the saved post/comments               |
| SocialCrawl    | Two comments returned with total=6, complete=true, no cursor; retry unchanged | Ambiguous collection metadata, not proof four public comments were inaccessible |

All four memos discuss the four Meta-glasses checkpoints or disclose gaps. Full
claim-by-claim and source-date verification remains pending. The original brief
did not explicitly require verbatim passages; these pilots are not retrospectively
regraded against the new clarification. All seven briefs now require exact
source-language excerpts, with labelled paraphrases/translations in the memo.

### Workflow-specific review

| Workflow                | Critical independent checks                                                                                                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Coding subscriptions    | Preserve plan/model/workload/date; distinguish firsthand limits, billing and support reports from rumors or jokes; do not infer fraud or coding superiority                                    |
| Celebrity tour backlash | Trace original statements and dated replies; separate supportive/critical reactions, reposts and later explanations; do not invent motives                                                     |
| CR7 / Portugal          | Establish the event before interpreting reactions; separate departure, selection and retirement; check Portuguese originals and translations; the supplied incident description remains a lead |
| Bali tourist trap       | Separate promotion from firsthand visits; date fees, currencies, transport/packages and queue/photo reports; do not generalize a scam allegation                                               |
| Paris scam claims       | Trace original theft/extortion/recovery claims, independent accounts and reposts; preserve unavailable originals; do not infer criminal guilt or prevalence                                    |
| Spotify AI music        | Separate synthetic identity, track provenance, recommendations, impersonation and payout complaints; do not establish AI origin or policy from an unsupported allegation                       |
| Meta glasses            | Preserve model/generation distinctions; separate owner utility, recording, visual AI, indicators, data handling and hypothetical misuse; give conditional advice and unresolved questions      |

## Normal runner reliability

The local Intermesh source already contains the report-redaction fix. The global
CLI was rebuilt and installed with `rtk pnpm dev:cli:install`. Future local runs
must use that fixed `inter`, consistently for setup, execution and export.

This is a documented local-runner exception to the repository's normal registry
pin, required for the requested report repair:

- Source commit: `3868ee83caca86cdb3f8cf59249d8c4da65b4640`.
- Relevant committed fixes: `c07f4172` and `e6c39b3c`.
- Source: `apps/eval-agent/src/results/trace/redact-trace-value.ts`.
- Executable: `/Users/ducngo/.nvm/versions/node/v22.23.2/bin/inter`.
- Resolved bundle SHA-256: `ed72c1f192401160f2f4dce6e895634dd1b1556a9052499f7c3c2b6c8ae47b87`.
- Locally fixed Codex adapter SHA-256: `1dad2b45aca50f7eb4358d027302d26301a2bf54c91d5c67d74d99c4dfeca1fb`.
- CLI reports version 0.4.5, but the registry's 0.4.5 bundle does **not** contain
  this fix. `pnpm exec inter` currently selects that registry bundle.
- No registry release was made for this task. A local two-line fix now gives
  the Codex subscription agent ownership of its uploaded `config.toml`.
  The first real Harbor launch exposed this startup failure; that interrupted
  run remains preserved. Five existing Python checks passed after the fix,
  and the CLI was rebuilt/reinstalled from main plus this local fix.
  Unrelated working-tree changes were preserved. Publish/pin a fixed release
  later to make this reproducible through the repository package alone.

Both formerly troublesome SociaVault and SocialCrawl reports were regenerated
offline with the normal fixed global runner. Private scratch copies adapted the
old identity schema and evidence paths solely for this compatibility check.
Both generated HTML, results JSON and available public traces. Assessment bytes
match the original checksums. Original run records and verdicts were untouched.

Private receipts, checksums and scratch evidence are under
`~/.intermesh/launchers/social-runner-verification/`; they are not public exports.
The successful check covers the two observed failure inputs, not every possible
large response or future concurrency level.

All four authored configurations now use the current `company.product` identity
schema. Model selection, seven scenarios and repetition count remain unchanged. On
October 6, the owner approved Codex and Claude subscription authentication,
concurrency 3 per provider and sequential provider execution. Codex subscription
trials sharing the login stay serialized while Claude and OpenCode use the other
slots. OpenCode keeps
DeepSeek API authentication. The dedicated Codex login is stored outside the
repository; Claude OAuth tokens are referenced through ignored local environment
files. Subscription model charges are unavailable, rather than API-billed costs. Shared briefs and review expectations were clarified consistently.

Verification on October 6: all four fixed-runner preparations and dry runs pass.
Type checking, all 13 existing tests and validation of 22 native report bundles
pass. The comparison's embedded data, JavaScript syntax, source hashes and
known-key scan also pass. Browser rendering was not checked because the browser
tool blocks local file URLs.

Two unrelated repository-wide checks remain blocked: lint reports seven errors
in `.local/api-costs/extract-mcp-calls.cjs`, and `eval:validate` stops at a missing
Playwright `eval.json`. Lint excluding the unrelated `.local` folder passes.
These files were not changed for this task.

Before launching after the credit top-ups, use the fixed global runner from this
repository:

```sh
rtk inter --project-dir . eval setup <evaluation-folder>
rtk inter --project-dir . --json --dry-run eval run <evaluation-folder>
```

Do not treat a dry run as proof of sufficient provider or model balance. Recheck
balances and model access before the authorized launch. The earlier pilot's
four sources should remain historical; run the revised full suite with new IDs.

## Comparison delivery

The preview uses the search comparison's palette, typography, tables, colored
interactive points, light/dark toggle and compact evidence accordions. It shows
only the four completed pilots. The final comparison should include:

- Native outcomes alongside independently reviewed claim support, citations,
  coverage and uncertainty; retain reviewer scope and unresolved checks.
- Task input/cached/output tokens, task execution time, MCP calls and recorded
  model estimates. Keep setup and self-review costs/time separate.
- Provider credit consumption and billing-derived API cost when available.
  Different credit units cannot be compared as dollars. Missing data is
  `Not collected`, never zero.
- Confirmed friction, the exact source trial/call, recovery and measured overhead
  where available. Keep agent errors distinct from provider problems.
- One provider comparison and workflow-level detail; no duplicated rankings.
  A quality/token graph becomes meaningful only after the relevant quality
  checks are completed. The current graph shows pilot effort only.

After the full run, export each native source bundle through the same fixed runner:

```sh
rtk inter --project-dir . eval results --run <run-id> --export <fresh-temporary-directory>
```

Verify identities, assessments, available trace inventory/hashes and secret
redaction before copying native bytes into `reports/evaluations/<provider>-<UTC>/`.
Build a separate dated comparison from those exact source IDs and the independent
review. Do not transform native outcomes or publish raw trajectories/private
workspaces. The preview has no public source-report links because these pilot
bundles have not been published in the current repository format.

## Credit links

- [SociaVault dashboard](https://sociavault.com/dashboard) · [Pricing](https://sociavault.com/pricing)
- [Social Fetch dashboard](https://app.socialfetch.dev/) · [Pricing](https://socialfetch.dev/pricing)
- [SocialCrawl login](https://www.socialcrawl.dev/auth/login) · [Pricing](https://www.socialcrawl.dev/pricing)

ScrapeCreators had sufficient balance at the last recorded check; this is not a
fresh balance measurement. Credit purchases and the full paid launch remain with
the user.

## Concurrency restart (7 October 2026)

The stopped 6 October run `eval-2026-10-06T170301320-df054137` retains its five
completed trials. The restarted suite schedules 84 fresh trials with concurrency
3 per provider and sequential providers. Codex stays on subscription; its login
is serialized before acquiring a Harbor trial slot. Cross-process login locks
wait asynchronously, and refreshed credentials are persisted before unlock.
The global CLI is rebuilt from the local Intermesh checkout with this runner
fix; the registry CLI does not contain the fix yet.

## Parallel provider launch (7 October 2026)

At the user's request, all four providers now run concurrently with three trial
slots per provider. The existing ScrapeCreators run remains active; only
SociaVault, Social Fetch and SocialCrawl were newly launched. The previous
sequential launcher was disabled to prevent duplicate launches. All providers
keep their original agent models and authentication; the shared Codex login
remains serialized across providers while Claude and OpenCode run in parallel.
