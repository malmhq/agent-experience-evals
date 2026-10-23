# Deployment-support fixtures

The Netlify and Vercel eval.json files are the two authored contracts. Each
contains Claude Code / Haiku and Codex / Luna with three repetitions. Three
read-only workflows per provider completed (36 total trials); three additional
write workflows per provider remain unrun (36 planned trials).

## Executed scope

The comparison used pinned provider CLIs and selected official Skills, not the
complete official MCP/plugin surfaces. Both clients received the same synthetic
repository revisions, prompts, budgets and Skill bytes. Source runs, native grades,
client versions and public trace hashes are retained in one derived report per
provider. Independent checks are separate: 34 passed, two Vercel/Codex answers
need review. Do not treat native completion as complete customer correctness.

The synthetic application exposes /version.json. Production serves a baseline;
the candidate fails with ERR_RELEASE_CONFIG_MISSING after renaming
config/release.json to config/releases.json; the repaired preview restores the
singular filename. The repaired preview was not promoted. A separate repository
and similarly named project serve as a decoy. The create-repository.py helper
creates local synthetic source; hosted resource creation is a separate operation.

All 36 selected before/after checks preserved the observed project/decoy,
deployments and markers. They are not whole-account audits. The verifier accepts
observed equivalent deployment URLs/role labels while retaining deployment,
source, state and content checks. Native grades were not changed to match the
operator checks. Read-only fixture manifests and captures remain private; use
manifest.example.json for field names, never example data as live evidence.

## Runner and authentication

At execution time, registry Intermesh 0.4.5 rejected subscription auth. The study
used an isolated unpublished subscription-capable runner. The current repository
pin is 0.4.6; configuration-only validation now passes without changing the saved
execution or its runner identity:

- Entry point: .intermesh/runtime/node_modules/@malmhq/intermesh-cli/dist/index.js
- JavaScript SHA-256: ed72c1f192401160f2f4dce6e895634dd1b1556a9052499f7c3c2b6c8ae47b87
- Runner archive SHA-256: 889d2ba07c0e7449189baae3faa177c863dab1e5d85647f75a72f0740216c321
- A recorded runtime-image dependency correction added OS curl for both providers.
- Runtime: Node 22.23.4, Claude Code 2.1.284, Codex 0.159.0, curl 7.88.1.
- Netlify image: sha256:4335bf82c7ceebb4fd3c3731ed1d9e5b695ddc586a1e3d1860feb46d13e9e332
- Vercel image: sha256:5bcbb21347ea2d224dffbae96c4c66b1216f092f54cae22fd28ce6b9ff935631

The exact study runner accepts both configs with eval setup NAME --check-only.
The current registry-pinned 0.4.6 also validates the same subscription configs.
No billing/authentication choice, saved execution or grade was changed for that
validation. The isolated study archive/runtime is not distributed in this PR. Read current managed Intermesh Skills and verify the
exact runner's help before any future setup or execution. No new runs are needed
to read the committed reports.

Provider/model credentials and fixture context belong in the ignored .env beside
each eval.json. The configs contain environment references only. Subscription
references are CLAUDE_CODE_OAUTH_TOKEN and CODEX_AUTH_JSON_PATH; do not put token
values or refreshable login files in Git. Saved-run operations require explicitly
loading the original provider environment because the saved run does not inherit
that sibling .env. Never print raw results or observations while inspecting them.

The executing runner enforced one trial per subscription run. The two client
queues could overlap; a requested total ceiling of five was not enabled. Run
locks were respected. Two infrastructure-interrupted saved trials were selectively
recovered; retained outcomes are not all uninterrupted first attempts.

## Independent verification and timing

verify.mjs captures provider state/logs/content through read-only routes and checks
saved answers. Run its self-test before changing it. Netlify markers were public
only for the approved synthetic fixture; Vercel protection remained enabled and
native vercel curl with the full URL supplied authenticated marker access.
A deliberately failed build can return exit 1 with valid hosted build-log evidence.

One Vercel/Claude repair-verification trial finished its task before laptop sleep,
but its debrief and whole-trial wall time overlapped sleep. The report flags that
trial and excludes those phases from latency interpretation; the original
158.533-second task timing and outcome are retained. No other task/debrief sleep
overlaps were identified among 36 retained trials. Do not subtract sleep to invent
corrected timings. Task time includes agent/runtime work and is not API latency.

## Held write workflows

The unrun workflows are launch-working-preview, repair-and-redeploy and
release-and-recover. Each attempt requires its own disposable project, source
branch/repository allocation and baseline. Do not reuse the frozen read-only
project or repeat trials against shared mutable state. inputs/workflow-allocation.json
is deliberately absent/ignored until a live fixture has passed independent
acceptance. prepare-workflow.mjs rejects missing, expired or mismatched context.

The current runner has no hosted per-trial allocator/reset or post-task verifier
hook. Select write attempts individually, with one repetition and fresh prepared
inputs; keep an external consumed-fixture journal. Before/after captures must be
independent. Release/recovery also requires observing the approved revision while
it actually serves production; an agent checkpoint is supporting evidence only.
verify-workflow.mjs refuses a complete pass without the needed phase evidence.
Git/source provenance, minimal repair, provider guidance and unrelated-state
preservation still require source/log/trace review.

Preserve Netlify's Git fix-forward guidance; do not substitute restore/publish
rollback. Vercel may use its documented promotion/rollback route. After each
attempt, independently verify all phases, retain evidence, clean up only the
allocated resources and verify deletion before allocating another fixture.
Docker teardown does not reset hosted state or refund hosting credits.

The evaluated accounts were Netlify Free and Vercel Pro. The write design needs
at least 360 Netlify production-deploy credits plus preparation and traffic;
recorded preparation raises the minimum to 405, beyond Free's 300-credit allowance.
An upgrade was prepared for review only; no purchase was authorized. Sufficient
approved hosting credits, live Git integration, phase capture, allocation/reset
and cleanup acceptance remain prerequisites. Recheck current account quotas and
billing before any writes. Attributable per-trial subscription cash charges are
unknown; do not report missing charges as zero or infer a provider cost ranking.
