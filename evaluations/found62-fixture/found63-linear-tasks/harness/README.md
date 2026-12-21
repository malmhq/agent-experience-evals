# FOUND-62 synthetic CLI rehearsal source, modified for FOUND-63

This directory is FOUND-62's rehearsal source, modified for the FOUND-63
revision. It is **not** the bytes of the verified FOUND-62 executions: the seed
data, search expectations, read requirement, six-trial allocation table and
hosted template now serve the FOUND-63 set (`MTEST-1`..`MTEST-4` plus
`found63-search-1/2`). No FOUND-63 rehearsal has been run, so none of the
FOUND-62 evidence or check counts below is claimed for these modified bytes.

The FOUND-62 source replaced the earlier draft's loopback guard/seam (`guard.ts`,
`upstream.ts`, `rehearsal.ts`) with the CLI-admission route: the packaged Malm
CLI submits one execution for the three-scenario, two-repetition matrix, and the
real controller preparation, trial, report and rerun admission run against a
fake upstream and a scripted model. `k3s/rehearse.py` is a derived,
synthetic-only copy rather than exact private source; see
[Out of scope](#out-of-scope).

Nothing here contacts Linear, a hosted Malm environment or a live credential.
No run state, log, built binary, `.env` or key file is included. The Go attempt
client stays byte-identical to the FOUND-62 copy. `hosted-setup.json` is this
revision's template (byte-identical to the revision-root copy) and carries the
FOUND-63 prompts, so it is not byte-identical to the FOUND-62 template.

This directory is **source packaging, not a runnable bundle**. It does not
create the Lima VM, k3s, registry, PostgreSQL cluster, object store or
evaluation artifact. Those are external infrastructure prerequisites. Do not
copy the private `live/` adapters or any credentialed path into this fixture;
the verified route below never runs them.

## Tracked source

Paths are relative to `harness/`; each row is copied to the same path below
`<malm-checkout>/.local/factory/found62/`. `SOURCES.sha256` is the parity
manifest and is not copied into the checkout.

| Path                                                 | Role                                                                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `found62/controller.ts`                              | Real controller ownership/admission/credential seam for the disposable database        |
| `found62/state.ts`                                   | Durable fixture state, allocator and receipt helpers                                   |
| `found62/trials.ts`                                  | Canonical six trial keys                                                               |
| `found62/mcp-server.mjs`                             | Stdio MCP source copied into the daemon image as `found62-mcp`                         |
| `found62/daemon/Dockerfile`                          | Daemon image: trial pod, model, guard and fake upstream                                |
| `found62/daemon/model.mjs`                           | Scripted OpenAI-compatible model; chooses one tool from the scenario prompt            |
| `found62/daemon/disposable-registry.py`              | mTLS image registry on the control node                                                |
| `found62/daemon/rehearse.py`                         | Daemon setup, image/server build, start/stop, wait, org refresh                        |
| `found62/daemon/found47-pin.patch`                   | Pinned-Connection check applied to a disposable Malm build copy                        |
| `found62/daemon/attempt-binding/apply.py`            | Applies the per-attempt overlay to a build copy                                        |
| `found62/daemon/attempt-binding/rehearsal-attempt.ts`| Derives/records one credential per owned execution/trial/attempt                       |
| `found62/daemon/server/main.go`                      | Go MCP candidate source (byte-equal to `inputs/attempt-client/main.go`)                |
| `found62/daemon/server/go.mod`                       | Go 1.24 module                                                                         |
| `found62/daemon/cli-admission/admit-six.ts`          | CLI admission: one execution, six trials, zero API-created attempts                    |
| `found62/daemon/cli-admission/allocations.ts`        | FOUND-63 six-trial issue/title allocation table shared with the admission              |
| `found62/daemon/cli-admission/verify-six.ts`         | Initial and `--retry` acceptance from the database, ledger and captured logs           |
| `found62/daemon/cli-admission/retry-six.ts`          | Attempt-2 rerun admission through `malm.accept_controller_rerun`                       |
| `found62/daemon/cli-admission/fixtures-six.py`       | Applies/retries attempt bindings, seeds upstream, snapshots, exports ledger, denies      |
| `found62/daemon/cli-admission/check-grant-bindings.py`| Rejects shared-credential bindings before delivery                                    |
| `found62/daemon/cli-admission/preflight-portable.py` | Read-only local preflight for the VM, services, artifact, CLI and client               |
| `found62/daemon/cli-admission/hosted-setup.json`     | Exact hosted template; Connection-bound guard token                                    |
| `found62/k3s/rehearse.py`                            | Derived synthetic-only copy: disposable Lima/k3s cluster, guard, fake upstream, placement control. Live/credentialed code is removed; the synthetic `MTEST-*` seed is this revision's. |
| `found62/k3s/image/Dockerfile`                       | Disposable k3s trial image used by the placement probes                                |
| `found62/k3s/image/guard.mjs`                        | Attempt-mode guard source                                                              |
| `found62/k3s/image/upstream.mjs`                     | Attempt-mode fake upstream source                                                      |
| `found62/k3s/image/pod-probe.mjs`                    | Probe run inside the controller-placed trial pod                                       |
| `found62/k3s/image/adapter-probe.mjs`                | Legacy guard-only adapter refusal probe; not dispatched by the synthetic-only route  |

## Out of scope

`seed.ts`, `retry.ts`, the loopback seam (`guard.ts`, `upstream.ts`,
`rehearsal.ts`), `live/`, and every live Linear path are outside this rehearsal.
The packaged `k3s/rehearse.py` is a derived, synthetic-only copy: its
`live`/`credentialed` actions, live adapter, Linear egress allowlist and real
MTEST team/project identifiers were removed. It is staged because
`daemon/rehearse.py` and `fixtures-six.py` import its synthetic helpers, not
because this package can reproduce the removed live route.

The unit modules still contain legacy usage comments and names from the
private rehearsal source (for example `daemon/rehearse.py` still documents
`seed.ts`, `start`, `wait` and `probes`; `k3s/image/guard.mjs` and
`upstream.mjs` still refer to the earlier `upstream.ts` seam). Those comments
are not part of the verified route. `verify-six.ts` and `retry-six.ts` also
declare a local, type-only `Plan` shape because the shared type module was not
packaged; it has no runtime effect.

Run state, pod logs, built binaries (`found62-mcp`, `staged-client`), key files
and `.env` stay outside Git. The recorded execution artifact SHA-256 is
`d5d1faeb282dca4869cdaf0bfac4ca80b605c11e86034f16dab8edef2b1c7427`; a rebuild
is not promised to reproduce it.

## Stage into a pinned checkout

```sh
MALM=<malm-checkout>
EVAL=<eval-repo>/.intermesh/evaluations/found63-linear-tasks-2026-11-24T170000Z
git -C "$MALM" switch --detach 6949dd5cf2ee0cea72fad534ed1a0aab6a81df25
mkdir -p "$MALM/.local/factory/found62"
cp -R "$EVAL/harness/found62/." "$MALM/.local/factory/found62/"
# `rehearse.py image` writes this archive with `docker save` and does not
# create the directory, so create the ignored cache before the cold bootstrap.
mkdir -p "$MALM/.local/factory/found62/k3s/cache"

export MALM EVAL
export WORK="$MALM/.local/factory/found62/daemon/state-six-run"
export ADMISSION="$MALM/.local/factory/found62/daemon/cli-admission/state-six"
export FOUND62_DAEMON_WORK="$WORK"
export FOUND62_ADMISSION_STATE="$ADMISSION"
# k3s/rehearse.py hard-codes this Lima home; keep manual limactl calls aligned.
export LIMA_HOME=/tmp/malm62-501-3b99246bb9
```

`FOUND62_DAEMON_WORK` is resolved when `daemon/rehearse.py` is imported, so
export it once, before every daemon action. The same `WORK` must hold
`setup.json`, `runtime-images.json`, `plan.json` and the built `found62-mcp`;
a default `daemon/state` plus a separate fresh work directory splits the
fixture state and is not a supported route.

The fixture source head is the PR #57 commit
`c5490918c26c96c30b7cb1325be4247ffe2dd596`. The controller source pin is Malm
`6949dd5cf2ee0cea72fad534ed1a0aab6a81df25`. The harness is copied into the
ignored `.local/factory/found62/` directory; no tracked Malm file is edited.
The overlay is gated by `CONTROLLER_REHEARSAL=1`, the pinned Connection ID and
both fixture paths.

## Disposable controller build overlay

The attempt-binding route builds the controller from a disposable build copy,
not from the checkout under `.local/factory/found62/`. Apply both fixture
overlays to that copy before the build. `BUILD` is the repository root of the
copy (the directory that contains `apps/`), not the controller directory or a
worktree used for tracked changes.

```sh
EVAL=<eval-repo>/.intermesh/evaluations/found63-linear-tasks-2026-11-24T170000Z
BUILD=<disposable-controller-build-copy>

# 1. Pinned-Connection check. The patch headers are a/... and b/..., so apply
#    it from the build root.
git -C "$BUILD" apply "$EVAL/harness/found62/daemon/found47-pin.patch"

# 2. Per-attempt overlay. The source requires the pin above first.
python3 "$EVAL/harness/found62/daemon/attempt-binding/apply.py" \
  --build "$BUILD"

# 3. Read-only verification; writes nothing.
python3 "$EVAL/harness/found62/daemon/attempt-binding/apply.py" \
  --build "$BUILD" --check
```

If `BUILD` is not a Git checkout, apply the same patch with
`patch -p1 -d "$BUILD" < "$EVAL/harness/found62/daemon/found47-pin.patch"`.
`apply.py --build` resolves the copy to an absolute path. Without `--build` it
reads `daemon/api-build-path`, which this source package does not include, so
pass `--build` explicitly. `--check` only verifies that the overlay files and
markers are present. The script refuses to apply the attempt overlay until
`rehearsalConnectionPermitted` from `found47-pin.patch` exists in
`credentials.ts`. These commands edit only the disposable build copy; do not
apply them to tracked source.

## Cold bootstrap prerequisites

These are required before the route starts. Where the staged source does not
contain the command that creates a piece, it is listed as a prerequisite rather
than guessed.

### Prebuilt evaluation artifact

`daemon/rehearse.py` expects a prebuilt artifact under the checkout's
`.local/eval-artifact/dist/eval-runtime/`:

- `preparation/runtime/coding-agents.Dockerfile`
- `preparation/runtime/runtime-images.json` (embedded catalog)
- `preparation/interfaces/mcp-readiness/`
- `evidence/cli-recorder/cli-recorder.mjs`

`record` requires `FOUND62_RUNTIME_DIRECTORY` (the installed artifact root) and
a 64-hex `FOUND62_RUNTIME_SHA256`. `preparation_preflight` then requires:

- `<runtime_directory>/dist/eval-runtime/preparation/runtime/runtime-images.json`;
- every catalog `image_id` loaded in guest Docker;
- guest Docker `29.9.2`;
- an enforcing `malm-build-v1` AppArmor profile;
- the pinned BuildKit image below, loaded with a matching image ID;
- the mTLS registry reachable with `/var/lib/malm-k3s/pki/{ca,client}.crt` and
  `client.key`, trusted by `/etc/rancher/k3s/registries.yaml`;
- at least 10 GiB free on `/var/lib/docker` and `/var/lib/malm`, and at least
  2 GiB `MemAvailable`.

Building the artifact and installing it under `/opt/malm/evals/<sha>` is not in
these sources. That build/install step, including
`MALM_RUNTIME_IMAGES_PATH`, is an explicit prerequisite.

`preflight-portable.py` is optional and read-only. It expects
`cli-admission/staged-client` with SHA-256
`d5d1faeb282dca4869cdaf0bfac4ca80b605c11e86034f16dab8edef2b1c7427`; the route
builds `WORK/found62-mcp` instead and does not create `staged-client`. Copy the
built client there before preflight, or treat that check as a known false
negative. Its PostgreSQL check is also pinned to guest `5432`; see
[Guest ports and connectivity](#guest-ports-and-connectivity).

### Separate PostgreSQL cluster and fixture roles

Use a dedicated, disposable PostgreSQL cluster. A new database alone is not
enough: migrations create cluster-wide roles. The verified run used these
roles:

- `postgres` — superuser for refresh and state reads. The route uses host
  `psql` over tunnel `55462`; the guest equivalent is `sudo -u postgres psql`;
- `malm_controller` — the controller DSN;
- `malm_api` — the request-scoped API role used for admission and rerun.

`admit-six.ts` runs `migrate(adminUrl)` and inserts one synthetic
`malm.organizations` row. The controller then owns preparation, attempts and
the report.

The retained sources name the database inconsistently, and the copies are not
edited here:

- `admit-six.ts`, `retry-six.ts` and `verify-six.ts` require a loopback URL
  whose path is exactly `/malm_found62_portable_refresh` and whose password is
  present. They derive the request-scoped `malm_api` role from that URL, so
  `malm_api` must have the same password as the admin URL;
- `daemon/rehearse.py` `record()` defaults to
  `postgres://malm_controller:...@127.0.0.1:5432/malm_found62`;
- `controller.ts` (the separate local seam, not the CLI-admission route)
  requires exactly `/malm_found62`;
- `daemon/rehearse.py` `sql()` is pinned to guest
  `psql -p 55432 -d malm_found62_portable_snp7579a`.

For this route, set one explicit controller DSN that names the **same**
disposable cluster and database as the CLI:

```sh
# Host CLI: tunnel 55462 -> guest 55434.
DB='postgres://postgres:<fixture-password>@127.0.0.1:55462/malm_found62_portable_refresh'
# Controller service inside the guest: the guest listener itself.
CONTROLLER_DB='postgres://malm_controller:<fixture-password>@127.0.0.1:55434/malm_found62_portable_refresh'
export DB CONTROLLER_DB
```

The final replay used cluster `found62final` on guest PostgreSQL port `55434`,
reached from the host through tunnel `55462`; the earlier packaged run used
guest `55433`. Pass `FOUND62_DAEMON_DATABASE_URL="$CONTROLLER_DB"` to
`record`; do not let it fall back to `malm_found62` on `5432`. Cluster
creation, role creation and both tunnels (database and S3) are external
prerequisites. Do not use `controller.ts` for this route.

### Daemon actions pinned to the legacy database

`daemon/rehearse.py` `sql()` still targets guest port `55432` and database
`malm_found62_portable_snp7579a`. These documented actions call it and must
not be run on this path:

- `start` (through `refresh_org()`);
- `wait` and `state` (through `state()` and `refresh_org()`);
- `verify` and `verify-workload` (through `state()` and `connection_state()`);
- `workload`, `restart-retry` and `restart-b` (they call `start`, `wait` or
  `refresh_org`).

`record`, `server`, `images`, `image`, `fixtures`, `stop`, `inputs`, `grant`,
`probes` and `stale` do not call the legacy `sql()`. The route below starts
the controller with the source setup minus that one legacy refresh, then uses
explicit read-only `psql` status checks and a bounded refresh loop instead of
`wait`.

### Object storage

- S3-compatible store for evaluation inputs and prepared objects, with buckets
  `malm-found62` and `malm-publications`; the final replay used new
  `malm-found62-portable-final` and `malm-publications-final` buckets so the
  prior buckets stayed intact;
- guest MinIO on `127.0.0.1:9000` (the `mc` alias used by the driver);
- host-side default endpoint `http://127.0.0.1:59000`, region `us-east-1`,
  reached through a host tunnel `59000 -> guest 9000` (Lima ignores every
  port forward);
- synthetic keys default to `found62` / `found62-local-secret`;
- runtime archives are read from `runtime-images/objects/<sha>.tar.gz` and
  installed on the guest at `/var/lib/malm-found62/runtime-images/<sha>.tar.gz`.

### Images, registry and storage paths

`daemon/rehearse.py image` writes its archive to
`<staged-checkout>/.local/factory/found62/k3s/cache/found62-daemon.tar` with
`docker save`, then imports it into the guest. Create that ignored directory
before running `image`; the script does not create it, and `docker save` fails
when the parent is absent.

- Lima `vz` VM named `malm-found62-k3s`, arm64, 2 CPU, 3 GiB memory, 16 GiB
  disk, no mounts, no SSH agent, all guest port forwards ignored.
  `k3s/rehearse.py` hard-codes `LIMA_HOME=/tmp/malm62-501-3b99246bb9`; the VM
  must be registered there, and manual `limactl` calls must use the same
  `LIMA_HOME`;

- Ubuntu 24.04 noble arm64
  `release-20260321` (`sha256:1ea801e659d2f5035ac294e0faab0aac9b6ba66753df933ba5c7beab0c689bd0`);
- k3s `v1.37.1+k3s1` (`sha256:a1561ca4aef8b99f5588a840d4468ac39c8c1cd92470bbcb9634823fa221741a`),
  cluster CIDR `10.68.0.0/16`, service CIDR `10.69.0.0/16`;
- namespaces `malm-rehearsal` (restricted Pod Security) and `malm-fixtures`;
- storage class `malm-trial-disk` (`rancher.io/local-path`, `Retain`,
  `WaitForFirstConsumer`);
- registry image
  `docker.io/library/registry@sha256:325b4b29b041e82803abeb703e201655e4e23ab83264ec1a7c9ddb0a5b14a6e0`
  on host port `5000`, data at `/var/lib/malm-k3s/registry`, PKI at
  `/var/lib/malm-k3s/pki`;
- attempt ledger at `/var/lib/malm-found62/guard/assignments.json`, attempt
  bindings at `/var/lib/malm-found62/attempt-bindings.json`, inputs at
  `/var/lib/malm-found62/inputs`, controller state under
  `/var/lib/malm-controller` (a non-canonical state root must be named with the
  controller ID).

`daemon/rehearse.py` additionally references `/opt/malm/daemon-launch.py`,
`/opt/malm/child/kubeconfig`, `/opt/malm/child/connection-keys.json` and
`/opt/malm/child/runtime/harbor-0.22.0/.venv/bin/python3`. Those launch and
child-runtime files are not in these sources and must be provisioned as
prerequisites.

### Cluster bootstrap

In the packaged synthetic-only copy, `k3s/rehearse.py up` builds the synthetic
trial image and deploys the guard and fake upstream. It no longer calls
`live_targets()` or builds the live adapter; those pieces were removed from the
public copy. The staged tree still cannot reproduce the private live route or
provision the external infrastructure (registered VM, registry, PostgreSQL,
object store, evaluation artifact) end to end. Provision those externally as
infrastructure prerequisites before running the daemon route. Do **not** copy
`live/` or a private credentialed adapter into this fixture; that path is not
part of the packaged source. `daemon/disposable-registry.py` can then create the
mTLS registry once k3s is running; it expects the single node to be named
`malm-found62-k3s`.

### Versions

| Component         | Version or digest                                                                    |
| ----------------- | ------------------------------------------------------------------------------------ |
| Host              | macOS on Apple Silicon; `limactl` >= 0.20; Docker                                     |
| Lima guest        | Ubuntu 24.04 arm64, 2 CPU / 3 GiB / 16 GiB                                           |
| k3s               | `v1.37.1+k3s1`                                                                        |
| Harbor            | `0.22.0`; `kubernetes` Python client `37.0.1`                                         |
| Guest Docker      | `29.9.2`                                                                              |
| BuildKit          | `moby/buildkit:v0.34.1-rootless@sha256:f68752a5a94acfcdad2d07867b7075601a421638e17fc5f28efc1c814d0c4f89` |
| Daemon image      | `node:22.23.2-bookworm-slim@sha256:48e4b67d85f87bd551df43704e24d252f56cc5f8e9718841aace50f19948f0f9`, tini `0.19.0-1+b3` |
| k3s trial image   | `node:22-bookworm-slim`, tini `0.19.0-1+b3`                                           |
| Agent             | `opencode-ai@1.19.4`; evaluation model `deepseek/deepseek-flash`                      |
| Attempt client    | Go module `go 1.24`; daemon builder `golang:1.27-bookworm` (tag only, not digest-pinned); static `linux/arm64`, `CGO_ENABLED=0`, `-trimpath`, `-ldflags="-s -w"`. The recorded executed artifact SHA-256 is `d5d1faeb…`; a rebuild with the current builder tag is not promised to reproduce it. |
| AppArmor          | `malm-build-v1` (enforce) for preparation; `malm-kubernetes-trial-v1` for trial pods  |

The fixture model (`daemon/model.mjs`) is scripted, not a provider. No model
key leaves the fixture namespace.

### Guest ports and connectivity

The Lima configuration ignores every guest port forward (`1-65535`, TCP and
UDP), so nothing is reachable from the host without an explicit operator
tunnel or `limactl shell`. In-guest listeners used by the fixture:

- `55434` — PostgreSQL listener used by the final replay (the earlier packaged
  run used `55433`); the controller DSN uses it directly inside the guest, and
  host tunnel `55462 -> 55434` serves the CLI scripts and `psql` checks;
- `5432` — PostgreSQL port that `preflight-portable.py` checks. This is a
  source-level mismatch for the verified route: a guest listening only on
  `55434` makes the preflight report a false negative, so rely on the explicit
  `psql` checks below or provide a `5432` listener;
- `55432` — stale PostgreSQL port hard-coded in `daemon/rehearse.py` `sql()`;
  do not use it;
- `9000` — MinIO, reached from the host through tunnel `59000 -> 9000`;
- `5000` — mTLS registry;
- `3115` — controller metrics;
- `8080` — guard, fake upstream and model pods, cluster-internal only.

Host-loopback defaults in the CLI scripts: public/private API `3100`/`3101`,
S3 `59000`, database tunnel `55462`. All of these are fixture-only and must be
loopback; `admit-six.ts` rejects a non-loopback database or S3 endpoint.

## Verified route

The route below is the order recorded for the final replay. Capturing the
`protected-after` snapshot, exporting the ledger, and running the deny probes
before `verify-six.ts` is required: the verifier reads
`protected-after.json`, `attempt-ledger.json` and `deny.json`.

The route assumes the host has `psql`, `python3` and `limactl`, that tunnel
`55462 -> 55434` and `59000 -> 9000` are open, and that `DB` and
`CONTROLLER_DB` point at the same disposable database. The only write in the
wait loop is the single synthetic organization refresh; every status query is
a read-only `SELECT`.

```bash
cd "$MALM"
DB='postgres://postgres:<fixture-password>@127.0.0.1:55462/malm_found62_portable_refresh'
CONTROLLER_DB='postgres://malm_controller:<fixture-password>@127.0.0.1:55434/malm_found62_portable_refresh'
set -euo pipefail

export DB CONTROLLER_DB
export FOUND62_DATABASE_URL="$DB"
export FOUND62_ATTEMPT_BINDINGS="$ADMISSION/attempt-bindings.json"
pnpm --filter @malmhq/malm build

# Cold bootstrap (artifact install is the prerequisite described above).
python3 .local/factory/found62/daemon/rehearse.py server
python3 .local/factory/found62/daemon/rehearse.py images
FOUND62_RUNTIME_DIRECTORY='<installed-artifact-root>' \
FOUND62_RUNTIME_SHA256='<64-hex>' \
FOUND62_REGISTRY_ENDPOINT='<https-registry>' \
FOUND62_DAEMON_DATABASE_URL="$CONTROLLER_DB" \
  python3 .local/factory/found62/daemon/rehearse.py record
python3 .local/factory/found62/daemon/rehearse.py image
python3 .local/factory/found62/daemon/rehearse.py fixtures

# 1. Admit one execution for the six-trial matrix; no attempt rows are created.
pnpm exec tsx .local/factory/found62/daemon/cli-admission/admit-six.ts

# 2. Apply the attempt bindings, seed the fake upstream, snapshot before.
python3 .local/factory/found62/daemon/cli-admission/fixtures-six.py apply \
  --state "$ADMISSION"

# 3. Start the source setup without start()'s legacy sql() refresh.
start_controller() {
  python3 - "$MALM" <<'PY'
import importlib.util
import sys
from pathlib import Path

root = Path(sys.argv[1])
spec = importlib.util.spec_from_file_location(
    "found62_daemon", root / ".local/factory/found62/daemon/rehearse.py"
)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
module.refresh_org = lambda: None  # start() must not call the legacy sql().
module.start()
PY
}

# 4. Read-only status polling plus a bounded organization refresh loop.
ORG=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["org_id"])' \
  "$WORK/plan.json")
wait_trial() {
  local trial=$1 attempt_no=$2
  local deadline=$((SECONDS + 2400)) refreshed=$((SECONDS - 35))
  local row execution attempt released action result
  while ((SECONDS < deadline)); do
    if ((SECONDS - refreshed >= 35)); then
      psql "$DB" -v ON_ERROR_STOP=1 -q -c \
        "UPDATE malm.organizations SET clerk_checked_at=clock_timestamp() WHERE id='$ORG'" \
        >/dev/null
      refreshed=$SECONDS
    fi
    row=$(psql "$DB" -v ON_ERROR_STOP=1 -tA -F '|' -c "
      SELECT e.status,
             a.status,
             (a.released_at IS NOT NULL),
             coalesce(e.controller_action->>'phase','') || ':' ||
             coalesce(e.controller_action->>'state',''),
             coalesce(e.result_head->>'protocol','')
        FROM malm.evaluation_executions e
        JOIN malm.trial_attempts a
          ON a.execution_id = e.id
       WHERE e.id = (
         SELECT execution_id
           FROM malm.trial_attempts
          WHERE trial_id = '$trial'
            AND attempt_no = $attempt_no
          ORDER BY trial_ordinal
          LIMIT 1
       )
         AND a.trial_id = '$trial'
         AND a.attempt_no = $attempt_no")
    IFS='|' read -r execution attempt released action result <<<"$row"
    case "$execution" in
      unknown)
        echo "FOUND62_WAIT: uncertain execution state" >&2
        return 1
        ;;
    esac
    if [[ "$action" == "report:unknown" ]]; then
      echo "FOUND62_WAIT: uncertain report state" >&2
      return 1
    fi
    if [[ "$attempt" == "failed" || "$attempt" == "cancelled" ]]; then
      echo "FOUND62_WAIT: terminal attempt $attempt" >&2
      return 1
    fi
    if [[ "$execution" == "completed" && "$attempt" == "completed" &&
      "$released" == "t" && "$action" == "report:finished" &&
      "$result" == "controller_execution_results_v1" ]]; then
      return 0
    fi
    if [[ "$execution" == "failed" || "$execution" == "cancelled" ]]; then
      echo "FOUND62_WAIT: terminal $execution" >&2
      return 1
    fi
    sleep 5
  done
  echo "FOUND62_WAIT: timed out: $row" >&2
  return 1
}

start_controller
wait_trial scenario-0-coding-agent-0-repeat-1 1

# 5. Capture logs, the after snapshot, ledger and denied-credential proofs.
limactl shell --workdir=/tmp malm-found62-k3s sudo -H -- \
  k3s kubectl --kubeconfig=/etc/rancher/k3s/k3s.yaml \
  logs -n malm-fixtures pod/found62-guard >"$ADMISSION/guard-initial.log"
limactl shell --workdir=/tmp malm-found62-k3s sudo -H -- \
  k3s kubectl --kubeconfig=/etc/rancher/k3s/k3s.yaml \
  logs -n malm-fixtures pod/found62-upstream >"$ADMISSION/upstream-initial.log"
python3 .local/factory/found62/daemon/cli-admission/fixtures-six.py snapshot \
  --state "$ADMISSION"
python3 .local/factory/found62/daemon/cli-admission/fixtures-six.py ledger \
  --state "$ADMISSION"
python3 .local/factory/found62/daemon/cli-admission/fixtures-six.py deny \
  --state "$ADMISSION"

# 6. Initial acceptance.
FOUND62_GUARD_LOG="$ADMISSION/guard-initial.log" \
FOUND62_UPSTREAM_LOG="$ADMISSION/upstream-initial.log" \
  pnpm exec tsx .local/factory/found62/daemon/cli-admission/verify-six.ts

# 7. Stop the controller, admit attempt 2 for one trial, restart.
python3 .local/factory/found62/daemon/rehearse.py stop
pnpm exec tsx .local/factory/found62/daemon/cli-admission/retry-six.ts \
  scenario-0-coding-agent-0-repeat-1
python3 .local/factory/found62/daemon/cli-admission/fixtures-six.py apply --retry \
  --state "$ADMISSION"
start_controller
wait_trial scenario-0-coding-agent-0-repeat-1 2

# 8. Deny/ledger again, then retry acceptance.
limactl shell --workdir=/tmp malm-found62-k3s sudo -H -- \
  k3s kubectl --kubeconfig=/etc/rancher/k3s/k3s.yaml \
  logs -n malm-fixtures pod/found62-guard >"$ADMISSION/guard-retry.log"
limactl shell --workdir=/tmp malm-found62-k3s sudo -H -- \
  k3s kubectl --kubeconfig=/etc/rancher/k3s/k3s.yaml \
  logs -n malm-fixtures pod/found62-upstream >"$ADMISSION/upstream-retry.log"
python3 .local/factory/found62/daemon/cli-admission/fixtures-six.py ledger \
  --state "$ADMISSION"
python3 .local/factory/found62/daemon/cli-admission/fixtures-six.py deny --retry \
  --state "$ADMISSION"
FOUND62_GUARD_LOG="$ADMISSION/guard-retry.log" \
FOUND62_UPSTREAM_LOG="$ADMISSION/upstream-retry.log" \
  pnpm exec tsx .local/factory/found62/daemon/cli-admission/verify-six.ts \
  --retry scenario-0-coding-agent-0-repeat-1
```

`retry-six.ts` must run while the controller is stopped and only after the
initial execution has a genuine prepared image, a finished parent report and a
`controller_execution_results_v1` result head. It admits attempt 2 for the same
execution, trial, ordinal, issue and title through
`malm.accept_controller_rerun`, with action revision 2. The controller rotates
the attempt credential and revokes attempt 1 in the same guarded ledger write;
`fixtures-six.py apply --retry` never rewrites the ledger.

`fixtures-six.py` requires an explicit `--state` (or `FOUND62_ADMISSION_STATE`)
for this route, because its default `state-six` is beside the script. The
initial `apply` takes `--retry` absent, `deny` takes `--retry` absent, and
`ledger` takes no `--retry`. After `retry-six.ts`, both `apply --retry` and
`deny --retry` are required: `apply --retry` only restarts the guard in
`attempt` mode, and `deny --retry` proves the rotated attempt-1 credential is
revoked. The docstring also lists `snapshot --retry`, but the source treats it
exactly like `snapshot` and rewrites `protected-after.json`; the verified
route does not use it, and retry acceptance does not read a retry-specific
snapshot.

## Snapshots and acceptance

- `fixtures-six.py apply` creates an empty guard ledger, restarts the guard in
  `attempt` mode, seeds the fake upstream with the known set `MTEST-1`,
  `MTEST-2`, `MTEST-3`, the `MTEST-4` decoy and each assigned
  `found63-search-*` issue (an assigned `MTEST-*` keeps its known-set entry and
  only takes the trial's upstream initial title), then records
  `protected-before.json` for all six assignments.
- `fixtures-six.py snapshot` records `protected-after.json` by reading each
  exact issue through the fake upstream snapshot route.
- `verify-six.ts` compares every non-title field as recorded; it does not
  normalize label order, so the label array must match exactly. It requires the
  two writable issues to move from `Baseline <ID>` to the expected title with
  exactly one accepted upsert each. Read and search trials must show no title
  change and no extra upsert.
- `verify-six.ts` also checks: one execution, six selected trials, concurrency
  one, six attempt rows with canonical ordinals `0..5`, one prepared image, a
  finished report, six live ledger assignments with distinct credential hashes,
  six claims bound to their own assignment, and accepted requests only inside
  the six. Both read repetitions share the read-only `MTEST-3` target; the
  writable `MTEST-1` and `MTEST-2` targets stay distinct and unshared.
- `--retry` additionally checks: attempt 2 keeps the execution and issue,
  attempt 1 stays completed, the attempt-1 credential is revoked with reason
  `rotated`, the retry claim uses the rotated assignment, the revoked and
  unassigned credentials are refused, and the upstream saw no new write.

Reset is not approved for live use. Before reset, the writer must be stopped and
proven stopped, `before.id == after.id` must hold, the protected-field diff must
be empty, and no mutation outcome may be `unknown`. Restore only
`initial_title`; read-only targets are never reset.

## Synthetic organization refresh

Admission and rerun admission read `organizations.clerk_checked_at` within 120
seconds. The verified run refreshed the single synthetic organization every 35
seconds from before controller start through retry, using only that
organization's ID. That 35-second cadence is the operator loop used for the
verified run, not a source constant: `admit-six.ts` refreshes before each CLI
call and on a 60-second interval, and `retry-six.ts` refreshes once before
rerun admission. `daemon/rehearse.py` would refresh on `start` and every 60
seconds in `wait`, but both actions call the legacy `sql()` and are replaced
above by `wait_trial`, which refreshes the same org every 35 seconds and polls
read-only status every 5 seconds. Without a refresh inside the 120-second
window, queued trials stall.

## Evidence and limits

The FOUND-62 final replay (on the unmodified FOUND-62 source, not this FOUND-63
copy) at fixture source head `c5490918c26c96c30b7cb1325be4247ffe2dd596` is
execution `e9840113-86a2-40f7-862d-b4a53f50009f`: **16/16 initial** and
**15/15 retry** checks, all seven attempts completed and released, and no active
model grants or node holds. The earlier packaged run
`6b2a5dbf-e947-4bf1-b39b-aca5cf27326a` passed the same 16 initial and 15 retry
checks. Both used a fake upstream, a scripted model and a synthetic
organization. They are not evidence about agent task quality, real Linear
behaviour, the FOUND-56 inspector contract, or a hosted deployment, and they do
not cover the FOUND-63 seed, allocation table or template in this directory.

The final replay used the existing disposable Lima guest, a new PostgreSQL
cluster `found62final` on guest port `55434`, and new `malm-found62-portable-final`
and `malm-publications-final` buckets so the prior clusters and buckets stayed
intact. No live Linear credential or write, production system, deployment,
publication, merge or Git/Linear write was used. The only issue writes were
synthetic `FOUND62-*` title upserts against the fixture upstream.

The packaged `k3s/rehearse.py` is a derived, synthetic-only copy. The private
live/credentialed actions, live adapter, Linear egress allowlist and real MTEST
team/project identifiers were removed; do not read the packaged route as
evidence that they were exercised. The source also keeps legacy usage comments
and names from the private rehearsal and a local type-only `Plan` declaration in
`verify-six.ts`/`retry-six.ts`; these are documentation and typing artifacts,
not part of the verified route. Real Linear fields such as priority, assignee,
archivedAt and createdAt, and the planned label-ID set comparison, remain
unproven.
