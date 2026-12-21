#!/usr/bin/env python3
"""FOUND-62 portable CLI rehearsal: local read-only preflight.

Checks, before the workload runs, that the selected existing Lima VM is
running in this local Lima instance, that the guest has at least 10 GiB free,
that the guest PostgreSQL and MinIO are listening, that the operator named the
runtime asset directory, that the packaged CLI and the staged per-attempt
client exist (client digest pinned), and that the local state roots hold no
earlier run. It reports every missing prerequisite at once.

It only reads: `limactl list`, and `df`/`ss` inside the guest. It does not
start, stop or forward the VM, run the workload, or touch Kubernetes, the
database or S3. It prints paths, ports and digests, never a credential.

    rtk proxy python3 .local/factory/found62/daemon/cli-admission/preflight-portable.py \
      --vm malm-found62-k3s --runtime-directory .local/eval-artifact

Exit 0 when ready; exit 2 with the missing prerequisites when not.
"""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
LOCAL = HERE.parent.parent
ROOT = HERE.parents[4]
CLIENT = HERE / "staged-client"
CLIENT_SHA256 = "d5d1faeb282dca4869cdaf0bfac4ca80b605c11e86034f16dab8edef2b1c7427"
CLI_BIN = ROOT / "apps/cli/dist/index.js"
RUNTIME_CATALOG = Path("dist/eval-runtime/preparation/runtime/runtime-images.json")
REQUIRED_FREE_BYTES = 10 * 1024**3
POSTGRES_PORT = 5432
MINIO_PORT = 9000


class PreflightError(RuntimeError):
    pass


def run(args, timeout=120):
    """Run one read-only command. LIMA_HOME is left exactly as the operator set it."""
    result = subprocess.run(
        [str(argument) for argument in args],
        capture_output=True,
        timeout=timeout,
    )
    if result.returncode != 0:
        detail = (result.stderr or result.stdout).decode(errors="replace").strip()[-500:]
        raise PreflightError(f"{Path(str(args[0])).name} exited {result.returncode}: {detail}")
    return result.stdout.decode(errors="replace")


def limactl(*args):
    if shutil.which("limactl") is None:
        raise PreflightError("limactl is not on PATH")
    return run(["limactl", *args])


def vm_record(vm):
    records = {}
    for line in limactl("list", "--json").splitlines():
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            continue
        records[row.get("name")] = row
    record = records.get(vm)
    if record is None:
        raise PreflightError(f"VM {vm} is not in this local Lima instance")
    return record


def guest(vm, *args):
    return limactl("shell", "--workdir=/tmp", vm, *args)


def available_bytes(vm):
    lines = guest(vm, "df", "-P", "-k", "/").splitlines()
    if len(lines) < 2 or len(lines[-1].split()) < 4:
        raise PreflightError("df did not report the guest root filesystem")
    return int(lines[-1].split()[3]) * 1024


def listening_ports(vm):
    ports = set()
    for line in guest(vm, "ss", "-ltn").splitlines()[1:]:
        fields = line.split()
        if len(fields) < 4:
            continue
        try:
            ports.add(int(fields[3].rsplit(":", 1)[1]))
        except (IndexError, ValueError):
            continue
    return ports


def digest(path):
    hasher = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            hasher.update(chunk)
    return hasher.hexdigest()


def state_root_markers(work, admission, allocator):
    return [
        work / "plan.json",
        admission / "assignment.json",
        admission / "attempt-bindings.json",
        admission / "workspace" / "eval.json",
        allocator / "rehearsal.json",
    ]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vm", required=True, help="existing local Lima VM name")
    parser.add_argument(
        "--runtime-directory",
        required=True,
        help="explicit runtime asset directory, e.g. .local/eval-artifact",
    )
    parser.add_argument(
        "--work",
        default=os.environ.get("FOUND62_DAEMON_WORK") or str(LOCAL / "daemon" / "state-six-run"),
    )
    parser.add_argument(
        "--admission", default=os.environ.get("FOUND62_ADMISSION_STATE") or str(HERE / "state-six")
    )
    parser.add_argument("--allocator", default=os.environ.get("FOUND62_ROOT") or "")
    arguments = parser.parse_args()

    work = Path(arguments.work).resolve()
    admission = Path(arguments.admission).resolve()
    allocator = Path(arguments.allocator).resolve() if arguments.allocator else work / "allocator"
    runtime = Path(arguments.runtime_directory).resolve()

    def vm_running():
        record = vm_record(arguments.vm)
        status = record.get("status") or "unknown"
        if status != "Running":
            raise PreflightError(f"VM {arguments.vm} is {status}, not Running")
        return {
            "status": status,
            "vm_type": record.get("vmType"),
            "arch": record.get("arch"),
            "lima_home": os.environ.get("LIMA_HOME") or "default",
        }

    def guest_free_space():
        available = available_bytes(arguments.vm)
        if available < REQUIRED_FREE_BYTES:
            raise PreflightError(
                f"guest root has {round(available / 1024**3, 2)} GiB free, 10 GiB required"
            )
        return {
            "available_bytes": available,
            "required_bytes": REQUIRED_FREE_BYTES,
            "available_gib": round(available / 1024**3, 2),
        }

    def service(port, name):
        ports = listening_ports(arguments.vm)
        if port not in ports:
            raise PreflightError(f"guest {name} is not listening on port {port}")
        return {"port": port, "listening": sorted(ports)}

    def runtime_directory():
        if not runtime.is_dir():
            raise PreflightError(f"runtime asset directory {runtime} does not exist")
        catalog = runtime / RUNTIME_CATALOG
        if not catalog.is_file():
            raise PreflightError(f"runtime asset directory {runtime} has no {RUNTIME_CATALOG}")
        return {"path": str(runtime), "catalog": str(catalog)}

    def packaged_cli():
        if not CLI_BIN.is_file() or CLI_BIN.stat().st_size == 0:
            raise PreflightError(f"packaged CLI {CLI_BIN} is missing; build it with pnpm")
        return {"path": str(CLI_BIN), "bytes": CLI_BIN.stat().st_size}

    def staged_client():
        if not CLIENT.is_file():
            raise PreflightError(f"staged per-attempt client {CLIENT} is missing")
        actual = digest(CLIENT)
        if actual != CLIENT_SHA256:
            raise PreflightError(f"{CLIENT.name} has SHA-256 {actual}, expected {CLIENT_SHA256}")
        return {"path": str(CLIENT), "sha256": actual}

    def unused_state_roots():
        markers = state_root_markers(work, admission, allocator)
        existing = [str(marker) for marker in markers if marker.exists()]
        if existing:
            raise PreflightError(
                "local state is already used by an earlier run: " + ", ".join(existing)
            )
        return {"checked": [str(marker) for marker in markers]}

    checks = {}
    missing = []
    order = (
        ("vm_running", vm_running),
        ("guest_free_space_10_gib", guest_free_space),
        ("guest_postgres_listening", lambda: service(POSTGRES_PORT, "PostgreSQL")),
        ("guest_minio_listening", lambda: service(MINIO_PORT, "MinIO")),
        ("runtime_directory", runtime_directory),
        ("packaged_cli", packaged_cli),
        ("staged_client", staged_client),
        ("local_state_roots_unused", unused_state_roots),
    )
    for name, function in order:
        try:
            checks[name] = {"ok": True, "detail": function()}
        except (PreflightError, OSError, ValueError, subprocess.SubprocessError) as error:
            checks[name] = {"ok": False, "detail": str(error)}
            missing.append(name)

    receipt = {
        "protocol": "found62_portable_cli_preflight_v1",
        "scope": "local read-only preflight; no workload, VM, Kubernetes, database or S3 change",
        "vm": arguments.vm,
        "checks": checks,
        "missing": missing,
        "ready": not missing,
    }
    print(json.dumps(receipt, indent=2))
    if missing:
        print(f"FOUND62_PREFLIGHT: missing {', '.join(missing)}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (PreflightError, subprocess.SubprocessError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(2)
