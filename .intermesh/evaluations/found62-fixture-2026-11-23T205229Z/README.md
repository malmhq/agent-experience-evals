# FOUND-62 synthetic Linear fixture

Three read, search and bounded-update scenarios against a disposable,
guarded Linear-shaped MCP fixture: one coding agent/model and two serial
repetitions. Nothing here contacts Linear or contains a live credential.

Status: synthetic fixture input only. `eval.json` is the check-only variant and
passes the pinned Intermesh 0.4.6 `--check-only` gate. No report, trace or
deployed evaluation is included. The `found62` company/product identity is
deliberately separate from the public Linear product.

The rehearsal harness is source-only and lives under `harness/`, outside
`inputs/`, so it is not uploaded into a trial workspace. It is the
CLI-admission route used for executions
`6b2a5dbf-e947-4bf1-b39b-aca5cf27326a` and
`e9840113-86a2-40f7-862d-b4a53f50009f`, not the earlier local loopback seam.
The package is **source plus external infrastructure prerequisites**: it does
not create the Lima VM, k3s cluster, registry, PostgreSQL cluster, object store
or evaluation artifact. Do not source private `live/` adapters for it.

## Files

| Path                           | Purpose                                                                                                                                                                                                                                            |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `eval.json`                    | Check-only Intermesh contract: three scenarios, one agent/model, two repetitions, concurrency one. It is the only authored evaluation config.                                                                                                      |
| `hosted-setup.json`            | Exact hosted template. It adds `name`, binds the guard token through a Connection, and stages the same `found62-mcp` executable. The pinned CLI rejects it; it is not the check-only config.                                                       |
| `fixture.json`                 | Validated synthetic seed shape, six attempt assignments, retry identity, protected fields and reset targets.                                                                                                                                       |
| `inputs/attempt-client/`       | Go source of the verified attempt client (SHA-256 `0de4a41f…`); built binary `d5d1fae…`.                                                                                                                                                           |
| `harness/`                     | Packaged source of the synthetic CLI rehearsal, parity manifest, prerequisites and route. `k3s/rehearse.py` is a derived, synthetic-only copy. It is source only; the VM, cluster, database, object store and artifact are external prerequisites. |
| `test/found62-fixture.test.ts` | Offline contract, allocation, template-parity, harness-parity and credential checks.                                                                                                                                                               |
| `.gitignore`                   | Keeps the built `found62-mcp` binary, local `.env` and rehearsal run state out of Git.                                                                                                                                                             |

## Check-only versus hosted

The tracked `eval.json` is deliberately the check-only variant. It differs from
`hosted-setup.json` in exactly three ways:

- it has no top-level `name`, which the pinned CLI 0.4.6 rejects;
- it binds `FOUND62_ISSUE_TOKEN` to an environment variable, not a Connection,
  which the pinned CLI also rejects;
- it keeps `evaluation_id` and `source.path = found62-mcp`; hosted admission
  removes the ID and stages the executable as `server`.

`--check-only` validates shape and reports missing local credential values. It
does not authenticate, prepare the client, start the fixture or prove a trial
can run.

## Attempt client

Build the Linux arm64 static binary from `inputs/attempt-client`, then stage it
beside `eval.json`; `source.path` is `found62-mcp`.

The module declares `go 1.24`. The staged daemon build
(`harness/found62/daemon/rehearse.py`) compiles the same source with
`golang:1.27-bookworm`, which is referenced by tag only and is not
digest-pinned. The earlier offline rebuild of the shared-grant client used the
`sha256:4fa7c968…` builder; that digest is not the attempt-client builder.

```sh
cd <eval-repo>/.intermesh/evaluations/found62-fixture-2026-11-23T205229Z/inputs/attempt-client
CGO_ENABLED=0 GOOS=linux GOARCH=arm64 \
  go build -trimpath -buildvcs=false -ldflags="-s -w" \
  -o ../../found62-mcp ./...
shasum -a 256 ../../found62-mcp
```

The recorded SHA-256 of the executed artifact is
`d5d1faeb282dca4869cdaf0bfac4ca80b605c11e86034f16dab8edef2b1c7427`.
That is evidence for the verified run, not a promise that a rebuild from this
source with the current builder tag reproduces it. `preflight-portable.py`
still checks the recorded value. Do not rebuild after editing the source and
expect a matching hash.

## Verified route

The controller source pin is Malm
`6949dd5cf2ee0cea72fad534ed1a0aab6a81df25`. The reusable source is tracked
under `harness/found62/` and is copied into a Malm checkout at that pin. The
verified route is:

1. stage the harness and build the packaged Malm CLI;
2. create the ignored `harness/found62/k3s/cache/` directory (or
   `<malm-checkout>/.local/factory/found62/k3s/cache/` after staging), then run
   the cold bootstrap: `rehearse.py server`, `images`, `record`, `image`,
   `fixtures` (the prebuilt evaluation artifact is an explicit prerequisite).
   `image` writes `k3s/cache/found62-daemon.tar` with `docker save`, and the
   script does not create that directory;
3. `admit-six.ts` submits one execution for the six-trial matrix;
4. `fixtures-six.py apply` binds attempts, seeds the fake upstream and snapshots
   before;
5. start the controller with the source setup minus its legacy `sql()`
   refresh, then wait through read-only `psql` status checks and the 35-second
   synthetic-organization refresh loop, then `fixtures-six.py snapshot`,
   `ledger`, `deny`, then `verify-six.ts`;
6. with the controller stopped, `retry-six.ts` admits attempt 2;
7. `fixtures-six.py apply --retry`, controller restart, wait for attempt 2
   through the same read-only `psql` loop, `ledger`, `deny --retry`, then
   `verify-six.ts --retry`.

The exact commands, versions, storage, PostgreSQL roles, guest ports, snapshots
and the 35-second synthetic organization refresh are in `harness/README.md`.

## Verified evidence

The final replay used the exact fixture source head
`c5490918c26c96c30b7cb1325be4247ffe2dd596` (PR #57). Execution
`e9840113-86a2-40f7-862d-b4a53f50009f` (disposable, synthetic, fake upstream,
scripted model) passed **16/16 initial** and **15/15 retry** checks, with all
seven attempt rows (six trials plus one retry) completed and released, and no
active model grants or node holds:

- one admitted execution with six distinct assignments and canonical ordinals;
- two exact reads, two known-set searches and two title-only writes, with no
  accepted request outside the six;
- protected fields unchanged and denied credentials refused;
- retry kept the same execution, trial, issue and title, rotated and revoked
  attempt 1's credential, preserved attempt 1 and wrote nothing new.

The earlier packaged run `6b2a5dbf-e947-4bf1-b39b-aca5cf27326a` also passed
16 initial and 15 retry checks. Receipts live in the disposable worktree and
are not tracked. This is not evidence about agent task quality, real Linear
behavior or the FOUND-56 inspector contract.

No live Linear credential or write, production system, deployment,
publication, merge or Git/Linear write was used. The only issue writes were
synthetic `FOUND62-*` title upserts against the fixture upstream.

## Prerequisites

1. **Synthetic only.** A dedicated fake upstream, the seeded `FOUND62-*` and
   `MTEST-*` issues, and the decoy. No live Linear team, project or issue.
2. **Fresh disposable state.** A separate PostgreSQL cluster (not only a new
   database, because migrations create cluster-wide roles), fresh namespaces,
   bucket state, registry, allocator, admission state and controller state; no
   other live execution and no state from an earlier run.
3. **Fresh organization.** Admission and rerun admission require an
   organization check newer than 120 seconds. The verified run refreshed the
   one synthetic organization every 35 seconds from before controller start
   through retry; without it, queued trials stall.
4. **Prebuilt artifact.** The evaluation runtime artifact, guest Docker
   `29.9.2`, the pinned BuildKit image, the `malm-build-v1` and
   `malm-kubernetes-trial-v1` AppArmor profiles, and the mTLS registry must
   already exist. See `harness/README.md` for the exact paths and the pieces
   that are not reproducible from these sources.
5. **Database naming and controller DSN.** The CLI scripts require database
   `malm_found62_portable_refresh`; `daemon/rehearse.py` `record()` defaults to
   `malm_found62` on `5432`, and its `sql()` is pinned to guest port `55432`
   and database `malm_found62_portable_snp7579a`. Set
   `FOUND62_DAEMON_DATABASE_URL` explicitly to the controller DSN on the same
   cluster and database as the CLI (final replay: cluster `found62final`, guest
   `55434`, host tunnel `55462`), and do not run daemon actions that call the
   legacy `sql()`. The earlier packaged run used guest `55433`. The exact
   commands are in `harness/README.md`; do not edit the staged copies.
6. **Pinned controller source and disposable build copy.** Malm `6949dd5c…`.
   Apply `daemon/found47-pin.patch` and then
   `daemon/attempt-binding/apply.py --build <build-root>` to the disposable
   controller build copy before building; the exact commands are in
   `harness/README.md`. The overlay is gated by `CONTROLLER_REHEARSAL=1`, the
   pinned Connection ID and both fixture paths; the production path is
   unchanged.
7. **Credentials.** `FOUND62_ISSUE_TOKEN` (guard) and `FOUND62_MODEL_KEY`
   (model) stay outside Git, chat and reports. The attempt credential is a
   per-attempt HMAC derivation, never the Connection bearer.

## Reset and uncertain writes

Not approved for live use. Before reset, the attempt receipt must bind team,
project, exact issue ID, attempt, source version, before/after snapshots and the
writer stop/release reference; `before.id == after.id`; the protected-field diff
must be empty; and no `mutation.outcome` may be `unknown`.

Stop the writer group and prove it stopped; cancellation alone is not proof.
Read the exact issue by ID, compare it with the after snapshot, restore only
`initial_title` for that one attempt, read it again, and verify the title and
every protected field. Seal a reset receipt and keep the original.

If a write may have applied without acknowledgement, do not resend it. Read the
exact issue, record what you observe, reconcile, then allow reset or a new
attempt with a new observation identity. Read-only targets are never reset.

## Limits

- The verified run used a fake upstream and a scripted model; it does not prove a
  real agent can complete these tasks or that Linear's API behaves the same way.
- The six `FOUND62-*` targets are synthetic, not live Linear issues.
- The FOUND-56 read-only inspector contract and a durable unknown-write marker
  for the credentialed path remain unproven.
- `seed.ts`, `retry.ts`, the loopback seam, `live/` and the credentialed Linear
  actions are out of scope. The packaged `k3s/rehearse.py` is a derived,
  synthetic-only copy: its live/credentialed actions, live adapter, Linear
  egress allowlist and real MTEST team/project identifiers were removed, while
  the synthetic helpers imported by `daemon/rehearse.py` and
  `fixtures-six.py` remain. Do not copy a private `live/` adapter into this
  fixture.
- Legacy excluded usage comments and type-only declarations remain in the
  packaged source. `daemon/rehearse.py` still documents `seed.ts`, `start`,
  `wait` and `probes`; the k3s guard/upstream comments still name the earlier
  `upstream.ts` seam; and `verify-six.ts`/`retry-six.ts` declare a local
  type-only `Plan` shape because the shared type module was not packaged. They
  are documentation and typing artifacts, not part of the verified route.
  Real Linear fields such as priority, assignee, archivedAt and createdAt, and
  the planned label-ID set comparison, remain unproven.
- A hosted rerun still needs the cold-bootstrap pieces listed in
  `harness/README.md`; this repository does not claim one. The shipped harness
  is source with infrastructure prerequisites, not a cluster/VM/database
  bootstrap.
