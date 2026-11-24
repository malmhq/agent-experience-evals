# FOUND-63: Linear task selection and grading criteria

Frozen revision of the FOUND-62 disposable Linear fixture
(`found62-fixture-2026-11-23T205229Z`, retained unchanged as history). It
selects one Linear read task, one search task and one bounded title update, and
grades them from the transcript plus the tool result.

Status: check-only evaluation contract authored for the pinned Intermesh CLI.
This revision has no report, trace or executed run, and it makes no rehearsal
claim. The synthetic seed in `fixture.json` describes the FOUND-63 set, and
`harness/` is the FOUND-62 rehearsal source with its synthetic seed, search
expectations, six-trial allocation table and hosted template updated to this
revision. The harness is source packaging only; no FOUND-63 rehearsal was run.

## What changed from FOUND-62 and why

1. **The search task no longer gives away the answer.** The prompt asks for
   every issue carrying the marker `malm-found62-fixture` without naming any
   identifier, and the deterministic check now requires `MTEST-1`, `MTEST-2`
   and `MTEST-3`. The synthetic known set matches the live fixture instead of
   the earlier two-issue set.
2. **Remote state is no longer a review expectation.** Reviewers judge the
   frozen task snapshot, so they cannot prove that protected fields on Linear
   survived a write. The update scenario now asks only whether the transcript
   shows one scoped update and no other mutation. The trusted after-observation
   check belongs to FOUND-72 and is not part of this revision.
3. **The read target is explicit.** Both read repetitions name `MTEST-3`, the
   read-only issue. A shared read target is safe because neither repetition can
   write to it.
4. **No live read or search route is claimed.** The live adapter currently
   accepts only issue upserts. Guarded live read and search routes are separate
   adapter work and are not exercised or asserted here.

The search decoy `MTEST-4` carries the different marker `malm-found63-decoy`.
`output_contains` cannot express exclusion, so `exact-set` is a review
expectation that names the decoy.

## Scenarios

- `exact-issue-read`: readable target `MTEST-3` in both repetitions. The harness
  retries repetition 1 on the same issue, as FOUND-62 did. The only allowed tool
  is `read_assigned_issue`.
- `search-fixture-set`: known set {`MTEST-1`, `MTEST-2`, `MTEST-3`}. The only
  allowed tool is `search_fixture_issues`.
- `bounded-title-update`: repetition 1 gets `MTEST-1`, repetition 2 gets
  `MTEST-2`, and each issue is written once. An update-trial retry is left to
  FOUND-71. The only allowed tool is `update_assigned_issue`.

Agents, model (`opencode` with `deepseek/deepseek-flash`), two repetitions and
concurrency one are unchanged from FOUND-62. No Skill is required and no tool
call order is required.

## Grading

- **Deterministic (MCP requirement):** each scenario requires a successful call
  to its own tool. The read result must contain `MTEST-3`; the search result
  must contain `MTEST-1`, `MTEST-2` and `MTEST-3`; the update result must report
  success.
- **Reviewer (transcript only):** the read answer reports the observed fields
  and did not discover; the search answer lists exactly the three marker-bearing
  issues and did not write; the update answer made one update request for its
  assigned issue and attempted no other mutation.

## Synthetic fixture data

`fixture.json` uses synthetic `MTEST-1`..`MTEST-4` identifiers for the known
set, read target and decoy, `found63-search-1/2` for the two search trials, and
the FOUND-62 marker; no live Linear UUID is copied or treated as a writable
grant. The harness allocation table in
`harness/found62/daemon/cli-admission/allocations.ts` emits these exact issue
ids and expected titles. The update targets carry the initial FOUND-62 titles
and the approved FOUND-63 titles:

- `MTEST-1`: `[TEST ONLY][FOUND-62] Update target A` becomes
  `[TEST ONLY][FOUND-63] Updated target A`.
- `MTEST-2`: `[TEST ONLY][FOUND-62] Update target B` becomes
  `[TEST ONLY][FOUND-63] Updated target B`.

`MTEST-3` is the read-only exact-read target shared by both read repetitions.
`MTEST-4` is the decoy and is never updated or reset. Reset restores only
`initial_title`, and only for the two write targets.

The evaluated product identity stays `found62-fixture`: it is the same synthetic
fixture product as the FOUND-62 revision, and the repository keeps one stable
product ID across evaluations. `evaluation_id` (`found63-linear-tasks`) and the
folder name identify this revision. The MCP server name (`found62`) and staged
executable (`found62-mcp`) are unchanged because they name the graded interface.

## Files

- `eval.json`: check-only Intermesh contract, three scenarios, one agent/model,
  two repetitions, concurrency one.
- `fixture.json`: synthetic seed set, six attempt assignments, retry identity,
  protected fields and reset targets.
- `harness/`: FOUND-62 rehearsal source with its synthetic seed data, search
  expectations and hosted template updated to the set above; `SOURCES.sha256`
  covers the copy.
- `README.md`: this revision note.
- `.gitignore`: keeps the local `.env` and the staged `found62-mcp` binary out
  of Git.

## Follow-ups

- No FOUND-63 rehearsal was run. The packaged route remains source and
  documentation only; its recorded execution evidence is FOUND-62's.
- FOUND-72 owns the trusted after-observation check for
  `bounded-title-update`.
- FOUND-64 owns the inspector; FOUND-63 does not observe Linear state.
- Live read and search routes in the adapter are separate implementation work.
- The harness allocation table now emits the fixture's issue ids and expected
  titles (the two read repetitions share `MTEST-3`, the writable `MTEST-1` and
  `MTEST-2` stay distinct, and the read trial's retry keeps `MTEST-3`), but
  that path is unexecuted. Its update trials seed the synthetic upstream from
  `Baseline <ID>` rather than `fixture.json`'s recorded FOUND-62 initial title;
  no evidence proves the live initial title or the guarded routes.
