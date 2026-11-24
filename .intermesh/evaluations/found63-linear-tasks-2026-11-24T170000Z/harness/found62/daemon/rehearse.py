#!/usr/bin/env python3
"""FOUND-62 daemon rehearsal orchestration.

Reuses the disposable k3s fixture (`k3s/rehearse.py`) for the cluster, the guard
and the fake upstream, and the FOUND-47 synthetic trial image layout for the
agent, the model and the pod. It adds only what the real controller daemon
needs: the daemon image, the per-claim guard grants, the per-attempt credential
facts the daemon resolves, daemon start/stop and the receipt checks.

The daemon and the trial image are local and synthetic. No live Linear call, no
real credential, no tracked change, no deployment, and no host kubecontext.

Usage, from the repository root:

    rtk proxy python3 .local/factory/found62/daemon/rehearse.py server
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py images
    # rebuild/reinstall the evaluation artifact with the catalog, then:
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py record
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py image
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py fixtures
    rtk proxy pnpm exec tsx .local/factory/found62/daemon/seed.ts a
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py inputs a
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py grant a
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py start
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py wait a
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py probes a
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py restart-retry
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py wait a-retry
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py probes a-retry
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py stale a
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py restart-b
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py wait b
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py probes b
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py verify
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py stop

Six canonical workload trials in order, then the real retry reuse:

    rtk proxy python3 .local/factory/found62/daemon/rehearse.py workload
    rtk proxy python3 .local/factory/found62/daemon/rehearse.py verify-workload

The `seed.ts`, `start`, `wait`, `probes`, `restart-retry`, `stale`, `restart-b`,
`workload` and `verify-workload` examples above are retained legacy usage
comments. They are outside the published CLI-admission route: some depend on
files that are not packaged, and the `start`/`wait` path calls the legacy `sql()`
that `harness/README.md` replaces. Do not run them as part of this fixture.
"""

import argparse
import hashlib
import importlib.util
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
LOCAL = HERE.parent
STATE = LOCAL / "state"
WORK = Path(os.environ["FOUND62_DAEMON_WORK"]).resolve() if "FOUND62_DAEMON_WORK" in os.environ else HERE / "state"
UP = WORK / "setup.json"
RECEIPT = STATE / "daemon-receipt.json"
SERVER = WORK / "found62-mcp"
RUNTIME_CATALOG = WORK / "runtime-images.json"
IMAGE_TAG = "found62-daemon:local"
GO_IMAGE = "golang:1.27-bookworm"
BUILDER_IMAGE = (
    "moby/buildkit:v0.34.1-rootless"
    "@sha256:f68752a5a94acfcdad2d07867b7075601a421638e17fc5f28efc1c814d0c4f89"
)
REGISTRY_PKI = "/var/lib/malm-k3s/pki"
SERVICE = "malm-found62-controller.service"
NAMESPACE = "malm-rehearsal"
FIXTURES = "malm-fixtures"
GUARD_STATE = "found62-guard-state"
GUEST_ATTEMPT_BINDINGS = "/var/lib/malm-found62/attempt-bindings.json"
KEYS = ("a", "a-retry", "b")
# Canonical order shared with workload/eval.json and ../trials.ts.
WORKLOAD_KEYS = (
    "scenario-0-coding-agent-0-repeat-1",
    "scenario-0-coding-agent-0-repeat-2",
    "scenario-1-coding-agent-0-repeat-1",
    "scenario-1-coding-agent-0-repeat-2",
    "scenario-2-coding-agent-0-repeat-1",
    "scenario-2-coding-agent-0-repeat-2",
)
RUNS = (*KEYS, *WORKLOAD_KEYS)
ORG_REFRESHES = 0


def load_k3s():
    spec = importlib.util.spec_from_file_location("found62_k3s", LOCAL / "k3s" / "rehearse.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.IMAGE_TAG = IMAGE_TAG
    return module


k3s = load_k3s()


def now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def plan() -> dict:
    return k3s.read_json(WORK / "plan.json")


def token_value() -> str:
    return k3s.read_json(WORK / "token.json")["token"]


def record() -> None:
    existing = k3s.read_json(UP) if UP.exists() else {}
    registry = (
        os.environ.get("FOUND62_REGISTRY_ENDPOINT") or existing.get("registry_endpoint") or ""
    ).rstrip("/")
    document = {
        **existing,
        "protocol": "found62_daemon_setup_v1",
        "database_url": os.environ.get(
            "FOUND62_DAEMON_DATABASE_URL",
            "postgres://malm_controller:found62-local@127.0.0.1:5432/malm_found62",
        ),
        "connection_keys_file": "/opt/malm/child/connection-keys.json",
        "runtime_directory": os.environ.get("FOUND62_RUNTIME_DIRECTORY", ""),
        "runtime_sha256": os.environ.get("FOUND62_RUNTIME_SHA256", ""),
        "registry_endpoint": (registry + "/") if registry else "",
        "inputs": "/var/lib/malm-found62/inputs",
        "s3_access_key": os.environ.get("FOUND62_S3_ACCESS_KEY", "found62"),
        "s3_secret_key": os.environ.get("FOUND62_S3_SECRET_KEY", "found62-local-secret"),
        "s3_bucket": os.environ.get("FOUND62_S3_BUCKET", "malm-found62"),
        "finished_at": now(),
    }
    if not document["runtime_directory"] or len(document["runtime_sha256"]) != 64:
        raise RuntimeError(
            "FOUND62_RUNTIME: set FOUND62_RUNTIME_DIRECTORY and FOUND62_RUNTIME_SHA256."
        )
    if not document["registry_endpoint"].startswith("https://"):
        raise RuntimeError(
            "FOUND62_REGISTRY: set FOUND62_REGISTRY_ENDPOINT to the disposable mTLS registry, "
            "for example https://192.168.5.15:5000/."
        )
    k3s.write_json(UP, document)
    print(json.dumps({"action": "record", **document}, indent=2))


def setup() -> dict:
    if not UP.exists():
        raise RuntimeError("FOUND62_DAEMON_SETUP: run the setup commands in daemon/README.md first.")
    document = k3s.read_json(UP)
    if not document.get("registry_endpoint"):
        raise RuntimeError(
            "FOUND62_DAEMON_SETUP: setup.json has no registry_endpoint; re-run `record` with "
            "FOUND62_REGISTRY_ENDPOINT."
        )
    return document


def run_key(value: str) -> str:
    if value in WORKLOAD_KEYS:
        return value
    mapping = {
        "a": WORKLOAD_KEYS[0],
        "a-retry": WORKLOAD_KEYS[0],
        "b": WORKLOAD_KEYS[1],
    }
    key = mapping.get(value)
    if key is None:
        raise RuntimeError(
            f"FOUND62_ACTION: unknown run {value}; use a, a-retry, b or a canonical trial key."
        )
    return key


def scenario_index(key: str) -> int:
    match = re.match(r"^scenario-(\d+)-", key)
    if not match:
        raise RuntimeError(f"FOUND62_TRIAL: {key} is not a canonical trial key.")
    return int(match.group(1))


def attempt(value: str) -> int:
    return 2 if value == "a-retry" else 1


def run_record(value: str) -> dict:
    record = plan()["runs"].get(run_key(value))
    if record is None:
        raise RuntimeError(f"FOUND62_NOT_SEEDED: seed {value} first.")
    return record


def build_image() -> str:
    existing = k3s.read_json(UP) if UP.exists() else {}
    if existing.get("image"):
        return existing["image"]
    k3s.run(
        [
            "docker",
            "build",
            "--platform",
            "linux/arm64",
            "-f",
            str(HERE / "Dockerfile"),
            "-t",
            IMAGE_TAG,
            str(LOCAL),
        ],
        timeout=1800,
    )
    archive = k3s.CACHE / "found62-daemon.tar"
    k3s.run(["docker", "save", "-o", str(archive), IMAGE_TAG], timeout=600)
    k3s.copy_in(archive, "/tmp/found62-daemon.tar")
    k3s.guest("k3s", "ctr", "-n", "k8s.io", "images", "import", "/tmp/found62-daemon.tar", timeout=900)
    listing = k3s.guest("k3s", "ctr", "-n", "k8s.io", "images", "ls", "-q").stdout.decode().splitlines()
    name = next((row for row in listing if row in {IMAGE_TAG, f"docker.io/library/{IMAGE_TAG}"}), None)
    if name is None:
        raise RuntimeError("FOUND62_IMAGE: the imported daemon image is missing.")
    detail = k3s.guest("k3s", "ctr", "-n", "k8s.io", "images", "ls", f"name=={name}").stdout.decode()
    rows = [row.split() for row in detail.splitlines()[1:] if row.strip()]
    digest = rows[0][2] if rows and len(rows[0]) > 2 else ""
    if not digest.startswith("sha256:"):
        raise RuntimeError(f"FOUND62_IMAGE: cannot read the digest from {detail}")
    reference = f"{name.rsplit(':', 1)[0]}@{digest}"
    k3s.guest("k3s", "ctr", "-n", "k8s.io", "images", "tag", name, reference)
    setup_doc = {
        **existing,
        "protocol": "found62_daemon_setup_v1",
        "image": reference,
        "image_tag": IMAGE_TAG,
        "finished_at": now(),
    }
    k3s.write_json(UP, setup_doc)
    print(json.dumps({"action": "image", **setup_doc}, indent=2))
    return reference


def build_server() -> str:
    """Compile the static linux/arm64 MCP candidate used by genuine preparation."""
    source = HERE / "server"
    if not (source / "main.go").exists() or not (source / "go.mod").exists():
        raise RuntimeError(f"FOUND62_SERVER: {source} is not the fixture Go module.")
    output = WORK / "server-build"
    output.mkdir(parents=True, exist_ok=True, mode=0o700)
    target = output / "found62-mcp"
    target.unlink(missing_ok=True)
    k3s.run(
        [
            "docker",
            "run",
            "--rm",
            "--platform",
            "linux/arm64",
            "-v",
            f"{source}:/src:ro",
            "-v",
            f"{output}:/out",
            "-w",
            "/src",
            "-e",
            "CGO_ENABLED=0",
            "-e",
            "GOOS=linux",
            "-e",
            "GOARCH=arm64",
            GO_IMAGE,
            "go",
            "build",
            "-trimpath",
            "-buildvcs=false",
            "-ldflags=-s -w",
            "-o",
            "/out/found62-mcp",
            "./...",
        ],
        timeout=1800,
    )
    data = target.read_bytes()
    if (
        len(data) < 64
        or data[0:4] != b"\x7fELF"
        or data[4] != 2
        or data[5] != 1
        or int.from_bytes(data[18:20], "little") != 183
    ):
        raise RuntimeError("FOUND62_SERVER: the compiled candidate is not a linux/arm64 ELF.")
    SERVER.write_bytes(data)
    SERVER.chmod(0o600)
    digest = hashlib.sha256(data).hexdigest()
    print(json.dumps({"action": "server", "path": str(SERVER), "bytes": len(data), "sha256": digest}, indent=2))
    return digest


def ensure_builder() -> str:
    """Pull and verify the pinned rootless BuildKit image identity."""
    k3s.guest("docker", "pull", BUILDER_IMAGE, timeout=1800)
    builder_id = k3s.guest(
        "docker", "image", "inspect", "--format", "{{.Id}}", BUILDER_IMAGE
    ).stdout.decode().strip()
    if builder_id != BUILDER_IMAGE.split("@")[1]:
        raise RuntimeError(
            "FOUND62_RUNTIME_CATALOG: the pinned BuildKit image identity differs. The guest "
            "Docker must use the containerd image store so an image ID is its OCI manifest "
            "digest; enable it and rebuild."
        )
    return builder_id


def runtime_catalog() -> dict:
    """Reuse the embedded catalog or build the pinned agent runtime in guest Docker."""
    artifact = k3s.ROOT / ".local/eval-artifact/dist/eval-runtime"
    base = artifact / "preparation/runtime/coding-agents.Dockerfile"
    readiness = artifact / "preparation/interfaces/mcp-readiness"
    recorder = artifact / "evidence/cli-recorder/cli-recorder.mjs"
    embedded_path = artifact / "preparation/runtime/runtime-images.json"
    setup_doc = k3s.read_json(UP) if UP.exists() else {}
    bucket = setup_doc.get("s3_bucket", "malm-found62")
    k3s.guest(
        "/usr/local/bin/mc",
        "alias",
        "set",
        "found62",
        "http://127.0.0.1:9000",
        setup_doc.get("s3_access_key", "found62"),
        setup_doc.get("s3_secret_key", "found62-local-secret"),
        check=False,
    )

    def loaded(image_id: str) -> bool:
        result = k3s.guest(
            "docker", "image", "inspect", "--format", "{{.Id}}", image_id, check=False
        )
        return result.returncode == 0 and result.stdout.decode().strip() == image_id

    def load_archive(image: dict) -> bool:
        key = image["archive"]["key"]
        target = f"found62/{bucket}/{key}"
        if k3s.guest("/usr/local/bin/mc", "stat", target, check=False).returncode != 0:
            return False
        try:
            k3s.guest(
                "/usr/local/bin/mc", "cp", "--quiet", target, "/tmp/found62-runtime-load.tar.gz"
            )
            k3s.guest(
                "docker", "load", "--input", "/tmp/found62-runtime-load.tar.gz", timeout=1200
            )
        except (k3s.FixtureError, RuntimeError):
            return False
        return loaded(image["image_id"])

    def load_host_image(image_id: str) -> bool:
        check = subprocess.run(
            ["docker", "image", "inspect", "--format", "{{.Id}}", image_id],
            capture_output=True,
            timeout=15,
        )
        if check.returncode != 0 or check.stdout.decode().strip() != image_id:
            return False
        tar = WORK / "runtime-host.tar"
        tar.unlink(missing_ok=True)
        try:
            k3s.run(
                ["docker", "image", "save", "--platform", "linux/arm64", "-o", str(tar), image_id],
                timeout=1200,
            )
            k3s.copy_in(tar, "/tmp/found62-runtime-host.tar")
            k3s.guest("docker", "load", "--input", "/tmp/found62-runtime-host.tar", timeout=1200)
        except (k3s.FixtureError, RuntimeError):
            return False
        return loaded(image_id)

    if embedded_path.exists():
        embedded = json.loads(embedded_path.read_text())
        ready = True
        for image in embedded["images"]:
            if (
                not loaded(image["image_id"])
                and not load_archive(image)
                and not load_host_image(image["image_id"])
            ):
                ready = False
                break
        if ready:
            builder_id = ensure_builder()
            k3s.write_json(RUNTIME_CATALOG, embedded)
            print(
                json.dumps(
                    {
                        "action": "images",
                        "catalog": str(RUNTIME_CATALOG),
                        "source": "embedded",
                        "images": [image["image_id"] for image in embedded["images"]],
                        "builder": builder_id,
                    },
                    indent=2,
                )
            )
            return embedded
    for path in (base, readiness, recorder):
        if not path.exists():
            raise RuntimeError(
                f"FOUND62_RUNTIME_CATALOG: {path} is missing; build the evaluation artifact first."
            )
    context = WORK / "runtime-build"
    if context.exists():
        shutil.rmtree(context)
    context.mkdir(parents=True, mode=0o700)
    shutil.copytree(readiness, context / "mcp-readiness-check")
    shutil.copyfile(recorder, context / "cli-recorder.mjs")
    recipe = (
        base.read_text()
        + "\nRUN npm install --global --libc=glibc --no-audit --no-fund opencode-ai@1.19.4"
        + " && rm -rf /root/.npm && opencode --version | grep -Fq 1.19.4\n"
        + "USER malm\nWORKDIR /workspace\n"
    )
    (context / "Dockerfile").write_text(recipe)
    recipe_sha256 = hashlib.sha256(recipe.encode()).hexdigest()
    tag = f"malm-eval-runtime:{recipe_sha256}"
    archive = WORK / "runtime-build.tar.gz"
    k3s.run(["tar", "-C", str(context), "-czf", str(archive), "."], timeout=300)
    k3s.copy_in(archive, "/tmp/found62-runtime-build.tgz")
    k3s.guest("rm", "-rf", "/tmp/found62-runtime-build")
    k3s.guest("install", "-d", "-m", "0700", "/tmp/found62-runtime-build")
    k3s.guest("tar", "-xzf", "/tmp/found62-runtime-build.tgz", "-C", "/tmp/found62-runtime-build")
    k3s.guest(
        "docker",
        "build",
        "--platform",
        "linux/arm64",
        "--tag",
        tag,
        "/tmp/found62-runtime-build",
        timeout=3600,
    )
    image_id = k3s.guest("docker", "image", "inspect", "--format", "{{.Id}}", tag).stdout.decode().strip()
    if not image_id.startswith("sha256:"):
        raise RuntimeError("FOUND62_RUNTIME_CATALOG: the built runtime has no image ID.")
    size = k3s.guest("docker", "image", "inspect", "--format", "{{.Size}}", tag).stdout.decode().strip()
    builder_id = ensure_builder()
    k3s.guest("rm", "-f", "/tmp/found62-runtime.tar", "/tmp/found62-runtime.tar.gz")
    k3s.guest(
        "docker",
        "image",
        "save",
        "--platform",
        "linux/arm64",
        "--output",
        "/tmp/found62-runtime.tar",
        image_id,
        timeout=1200,
    )
    k3s.guest(
        "sh",
        "-c",
        "gzip -n -9 -c /tmp/found62-runtime.tar > /tmp/found62-runtime.tar.gz",
        timeout=1200,
    )
    sha256 = k3s.guest("sha256sum", "/tmp/found62-runtime.tar.gz").stdout.decode().split()[0]
    archive_bytes = int(k3s.guest("stat", "-c", "%s", "/tmp/found62-runtime.tar.gz").stdout.decode().strip())
    unpacked_bytes = int(k3s.guest("stat", "-c", "%s", "/tmp/found62-runtime.tar").stdout.decode().strip())
    k3s.guest(
        "sh",
        "-c",
        "install -d -m 0750 /var/lib/malm-found62/runtime-images && "
        f"install -m 0640 /tmp/found62-runtime.tar.gz /var/lib/malm-found62/runtime-images/{sha256}.tar.gz",
    )
    document = {
        "schema_version": 1,
        "platform": "linux/arm64",
        "recipe_sha256": recipe_sha256,
        "images": [
            {
                "kind": "agent",
                "installations": ["opencode@1.19.4"],
                "reference": tag,
                "image_id": image_id,
                "unpacked_bytes": unpacked_bytes,
                "image_bytes": int(size),
                "archive": {
                    "key": f"runtime-images/objects/{sha256}.tar.gz",
                    "sha256": sha256,
                    "bytes": archive_bytes,
                },
            }
        ],
    }
    k3s.write_json(RUNTIME_CATALOG, document)
    print(
        json.dumps(
            {
                "action": "images",
                "catalog": str(RUNTIME_CATALOG),
                "image": image_id,
                "builder": builder_id,
                "next": (
                    "Rebuild the evaluation artifact with "
                    f"MALM_RUNTIME_IMAGES_PATH={RUNTIME_CATALOG}, reinstall it under "
                    "/opt/malm/evals/<sha>, then run `rehearse.py record` with the new SHA."
                ),
            },
            indent=2,
        )
    )
    return document


def upload_inputs(value: str) -> None:
    """Upload the exact frozen input manifest and files the preparation stages."""
    if value not in RUNS:
        raise RuntimeError(f"FOUND62_INPUTS: unknown run {value}.")
    key = run_key(value)
    path = WORK / f"inputs-{key}.json"
    if not path.exists():
        path = WORK / f"inputs-{value}.json"
    if not path.exists():
        raise RuntimeError(
            f"FOUND62_INPUTS: {path} is missing; run `seed.ts trial {key}` first."
        )
    document = k3s.read_json(path)
    setup_doc = setup()
    bucket = setup_doc["s3_bucket"]
    manifest_path = WORK / document["manifest"]["file"]
    manifest_bytes = manifest_path.read_bytes()
    if (
        len(manifest_bytes) != document["manifest"]["bytes"]
        or hashlib.sha256(manifest_bytes).hexdigest() != document["manifest"]["sha256"]
    ):
        raise RuntimeError("FOUND62_INPUTS: the frozen manifest bytes changed after seeding.")
    uploads = [
        {
            "key": document["manifest"]["key"],
            "name": "manifest.json",
            "bytes": manifest_bytes,
            "sha256": document["manifest"]["sha256"],
        }
    ]
    for file in document["files"]:
        source = WORK / file["source"]
        body = source.read_bytes()
        if len(body) != file["bytes"] or hashlib.sha256(body).hexdigest() != file["sha256"]:
            raise RuntimeError(
                f"FOUND62_INPUTS: {source} changed after seeding; reseed instead of uploading."
            )
        uploads.append(
            {"key": file["key"], "name": f"input-{file['path']}", "bytes": body, "sha256": file["sha256"]}
        )
    k3s.guest(
        "/usr/local/bin/mc",
        "alias",
        "set",
        "found62",
        "http://127.0.0.1:9000",
        setup_doc["s3_access_key"],
        setup_doc["s3_secret_key"],
    )
    k3s.guest("/usr/local/bin/mc", "mb", "--ignore-existing", f"found62/{bucket}")
    for upload in uploads:
        remote = f"/tmp/found62-inputs/{upload['name']}"
        k3s.put(remote, upload["bytes"], 0o600)
        k3s.guest(
            "/usr/local/bin/mc",
            "cp",
            "--quiet",
            remote,
            f"found62/{bucket}/{upload['key']}",
        )
        actual = k3s.guest(
            "/usr/local/bin/mc", "cat", f"found62/{bucket}/{upload['key']}"
        ).stdout
        if hashlib.sha256(actual).hexdigest() != upload["sha256"]:
            raise RuntimeError(
                f"FOUND62_INPUTS: object {upload['key']} does not match its frozen bytes."
            )
    print(
        json.dumps(
            {"action": "inputs", "run": value, "bucket": bucket, "objects": len(uploads)},
            indent=2,
        )
    )


def preparation_preflight() -> None:
    """Fail before claim if the guest cannot run the real preparation safely."""
    setup_doc = setup()
    catalog = (
        f"{setup_doc['runtime_directory']}/dist/eval-runtime/preparation/runtime/runtime-images.json"
    )
    if k3s.guest("test", "-f", catalog, check=False).returncode != 0:
        raise RuntimeError(
            f"FOUND62_PREPARATION: {catalog} is missing. Run `rehearse.py images`, rebuild the "
            "evaluation artifact with MALM_RUNTIME_IMAGES_PATH, reinstall it under "
            "/opt/malm/evals, and record the new runtime SHA."
        )
    version = k3s.guest("docker", "version", "--format", "{{.Server.Version}}").stdout.decode().strip()
    if version != "29.9.2":
        raise RuntimeError(
            f"FOUND62_PREPARATION: guest Docker {version!r} differs from the pinned 29.9.2."
        )
    profiles = k3s.guest("cat", "/sys/kernel/security/apparmor/profiles").stdout.decode()
    if "malm-build-v1 (enforce)" not in profiles:
        raise RuntimeError(
            "FOUND62_PREPARATION: the enforcing malm-build-v1 AppArmor profile is not loaded. "
            "Install it from infra/ansible/roles/eval-worker/security/malm-build-v1, then load it."
        )
    builder_id = k3s.guest(
        "docker", "image", "inspect", "--format", "{{.Id}}", BUILDER_IMAGE, check=False
    )
    if builder_id.returncode != 0 or builder_id.stdout.decode().strip() != BUILDER_IMAGE.split("@")[1]:
        raise RuntimeError(
            "FOUND62_PREPARATION: the pinned BuildKit image is absent or its identity differs; "
            "run `rehearse.py images` and check the containerd image store."
        )
    catalog_doc = json.loads(k3s.guest("cat", catalog).stdout.decode())
    for image in catalog_doc["images"]:
        if (
            k3s.guest(
                "docker", "image", "inspect", "--format", "{{.Id}}", image["image_id"], check=False
            ).returncode
            != 0
        ):
            raise RuntimeError(
                f"FOUND62_PREPARATION: runtime image {image['image_id']} is not loaded in guest Docker."
            )
    endpoint = setup_doc["registry_endpoint"].rstrip("/")
    for name in ("ca.crt", "client.crt", "client.key"):
        path = f"{REGISTRY_PKI}/{name}"
        if k3s.guest("test", "-r", path, check=False).returncode != 0:
            raise RuntimeError(f"FOUND62_PREPARATION: registry credential {path} is not readable.")
    probe = k3s.guest(
        "curl",
        "-fsS",
        "--cacert",
        f"{REGISTRY_PKI}/ca.crt",
        "--cert",
        f"{REGISTRY_PKI}/client.crt",
        "--key",
        f"{REGISTRY_PKI}/client.key",
        f"{endpoint}/v2/",
        check=False,
    )
    if probe.returncode != 0:
        raise RuntimeError(
            f"FOUND62_PREPARATION: the mTLS registry at {endpoint} is not reachable with the "
            "staged client certificate."
        )
    registries = k3s.guest("cat", "/etc/rancher/k3s/registries.yaml", check=False)
    netloc = endpoint.split("://", 1)[1]
    if registries.returncode != 0 or netloc not in registries.stdout.decode():
        raise RuntimeError(
            "FOUND62_PREPARATION: /etc/rancher/k3s/registries.yaml does not trust the "
            f"registry {netloc} for trial image pulls."
        )
    for path in ("/var/lib/docker", "/var/lib/malm"):
        free = k3s.guest("df", "-Pk", path).stdout.decode().splitlines()[-1].split()
        if int(free[3]) < 10 * 1024 * 1024:
            raise RuntimeError(
                f"FOUND62_PREPARATION: {path} has less than 10 GiB free; the preparation "
                "disk budget is 8 GiB. Enlarge the disposable VM before running preparation."
            )
    available = k3s.guest("sh", "-c", "awk '/MemAvailable/{print $2}' /proc/meminfo").stdout.decode().strip()
    if int(available) < 2 * 1024 * 1024:
        raise RuntimeError(
            "FOUND62_PREPARATION: less than 2 GiB is available for the 1792 MiB preparation "
            "slice plus the builder. Enlarge the disposable VM before running preparation."
        )


def model_manifest(reference: str) -> dict:
    return {
        "apiVersion": "v1",
        "kind": "Pod",
        "metadata": {"name": "found62-model", "namespace": FIXTURES, "labels": {"app": "found62-model", "malm-fixture": "target"}},
        "spec": {
            "restartPolicy": "Never",
            "enableServiceLinks": False,
            "automountServiceAccountToken": False,
            "terminationGracePeriodSeconds": 1,
            "containers": [
                {
                    "name": "model",
                    "image": reference,
                    "imagePullPolicy": "Never",
                    "command": ["/usr/local/bin/node", "/opt/found62/model.mjs"],
                    "env": [
                        {
                            "name": "FOUND62_MODEL_KEY",
                            "valueFrom": {"secretKeyRef": {"name": "found62-model", "key": "FOUND62_MODEL_KEY"}},
                        }
                    ],
                    "ports": [{"name": "http", "containerPort": 8080}],
                    "readinessProbe": {"httpGet": {"path": "/health", "port": 8080}, "periodSeconds": 2},
                    "securityContext": {
                        "allowPrivilegeEscalation": False,
                        "capabilities": {"drop": ["ALL"]},
                    },
                }
            ],
        },
    }


def deploy_model(reference: str, key: str) -> str:
    for kind, name in (("pod", "found62-model"), ("service", "found62-model"), ("secret", "found62-model")):
        k3s.kubectl("delete", kind, name, "-n", FIXTURES, "--ignore-not-found", "--wait=true")
    k3s.apply(
        {
            "apiVersion": "v1",
            "kind": "Secret",
            "metadata": {"name": "found62-model", "namespace": FIXTURES},
            "type": "Opaque",
            "stringData": {"FOUND62_MODEL_KEY": key},
        }
    )
    k3s.apply(
        {
            "apiVersion": "v1",
            "kind": "Service",
            "metadata": {"name": "found62-model", "namespace": FIXTURES},
            "spec": {"selector": {"app": "found62-model"}, "ports": [{"port": 8080, "targetPort": 8080}]},
        }
    )
    k3s.apply(model_manifest(reference))
    k3s.kubectl("wait", "--for=condition=Ready", "pod/found62-model", "-n", FIXTURES, "--timeout=240s")
    ip = k3s.kubectl(
        "get", "pod", "found62-model", "-n", FIXTURES, "-o", "jsonpath={.status.podIP}"
    ).stdout.decode().strip()
    if not ip.startswith("10.68."):
        raise RuntimeError(f"FOUND62_MODEL: model pod IP {ip!r} is outside the cluster CIDR.")
    return f"http://{ip}:8080/"


def fixtures() -> None:
    reference = build_image()
    setup_doc = setup()
    key = setup_doc.get("model_key") or secrets.token_urlsafe(32)
    if len(key) < 20:
        raise RuntimeError("FOUND62_MODEL_KEY: use a synthetic key of at least 20 bytes.")
    k3s.deploy_services()
    # The guard Service must select only the guard, never the model pod that also
    # carries `malm-fixture: target` for the fixture egress allowance.
    k3s.apply(
        {
            "apiVersion": "v1",
            "kind": "Service",
            "metadata": {"name": "found62-guard", "namespace": FIXTURES},
            "spec": {"selector": {"app": "found62-guard"}, "ports": [{"port": 8080, "targetPort": 8080}]},
        }
    )
    model_url = deploy_model(reference, key)
    setup_doc.update({"model_url": model_url, "model_key": key, "finished_at": now()})
    k3s.write_json(UP, setup_doc)
    print(json.dumps({"action": "fixtures", "model_url": model_url, "image": reference}, indent=2))


def capture_logs() -> None:
    """Keep earlier guard/upstream decisions; a guard restart drops pod logs."""
    merged = {"decisions": [], "requests": []}
    if (WORK / "logs.json").exists():
        merged = k3s.read_json(WORK / "logs.json")
    try:
        decisions, requests = logs()
    except Exception:
        decisions, requests = [], []
    known = {(entry.get("at"), entry.get("grant_id"), entry.get("reason")) for entry in merged["decisions"]}
    for entry in decisions:
        if (entry.get("at"), entry.get("grant_id"), entry.get("reason")) not in known:
            merged["decisions"].append(entry)
    seen = {(entry.get("at"), entry.get("issue_id"), entry.get("accepted")) for entry in merged["requests"]}
    for entry in requests:
        if (entry.get("at"), entry.get("issue_id"), entry.get("accepted")) not in seen:
            merged["requests"].append(entry)
    k3s.write_json(WORK / "logs.json", merged)


def grants(value: str) -> None:
    capture_logs()
    record = run_record(value)
    bearer = token_value()
    fingerprint = k3s.sha256(bearer)
    issued = datetime.now(timezone.utc)
    stamp = issued.isoformat().replace("+00:00", "Z")
    state = {
        "protocol": "found62_guard_state_v1",
        "connection": {
            "id": plan().get("connection_id"),
            "version": plan().get("connection_version", 1),
            "bearer_sha256": fingerprint,
        },
        "grants": {},
    }
    current = {
        "grant_id": f"claim-{secrets.token_hex(24)}",
        "execution_id": record["execution_id"],
        "trial_id": record["trial_id"],
        "attempt_no": attempt(value),
        "issue_id": record["issue_id"],
        "title": record["title"],
        "bearer_sha256": fingerprint,
        "issued_at": stamp,
        "expires_at": (issued + timedelta(minutes=30)).isoformat().replace("+00:00", "Z"),
        "revoked_at": None,
        "revoked_reason": None,
    }
    state["grants"][current["grant_id"]] = current
    if value in WORKLOAD_KEYS or value == "a-retry":
        # The ordered workload runs one claim at a time. Carry every earlier
        # snapshot forward as revoked so no stale claim can remain live.
        previous = [path.name for path in sorted(WORK.glob("grants-*.json"))]
    else:
        previous = {"b": ["grants-a.json", "grants-a-retry.json"]}.get(value, [])
    for name in previous:
        path = WORK / name
        if not path.exists():
            continue
        for grant in k3s.read_json(path).get("grants", {}).values():
            stale = {
                **grant,
                "revoked_at": grant.get("revoked_at") or stamp,
                "revoked_reason": grant.get("revoked_reason") or "stale",
            }
            state["grants"][stale["grant_id"]] = stale
    k3s.apply(
        {
            "apiVersion": "v1",
            "kind": "ConfigMap",
            "metadata": {"name": GUARD_STATE, "namespace": FIXTURES},
            "data": {"grants.json": json.dumps(state)},
        }
    )
    seed = k3s.fixture_upstream_seed({"grant": current, "token": bearer})
    if value in WORKLOAD_KEYS and scenario_index(value) == 2:
        assigned = next(item for item in seed if item["issue_id"] == current["issue_id"])
        assigned["title"] = f'Baseline {current["issue_id"]}'
    k3s.seed_upstream(seed)
    k3s.kubectl("delete", "pod", "found62-guard", "-n", FIXTURES, "--ignore-not-found", "--wait=true")
    k3s.apply(k3s.guard_manifest())
    k3s.kubectl("wait", "--for=condition=Ready", "pod/found62-guard", "-n", FIXTURES, "--timeout=240s")
    k3s.write_json(WORK / f"grants-{value}.json", state)
    print(json.dumps({"action": "grant", "run": value, "live": current["grant_id"], "grants": len(state["grants"])}, indent=2))


def grant_snapshot(value: str) -> dict:
    path = WORK / f"grants-{value}.json"
    if not path.exists():
        raise RuntimeError(f"FOUND62_GRANT: {path} is missing; run the grant action for {value} first.")
    return k3s.read_json(path)


def live_claim(value: str) -> dict:
    live = [entry for entry in grant_snapshot(value)["grants"].values() if not entry.get("revoked_at")]
    if len(live) != 1:
        raise RuntimeError(f"FOUND62_GRANT: expected one live claim for {value}, found {len(live)}.")
    return live[0]


def revoked_claim(value: str) -> dict:
    # With the retry gate open, A's revoked attempt-1 grant comes from the
    # a-retry snapshot. With the gate blocked, granting B revokes A's grant in
    # the guard state, so the b snapshot also carries it.
    names = {"a": ["a-retry", "b"], "a-retry": ["a-retry"], "b": ["b"]}[value]
    for name in names:
        path = WORK / f"grants-{name}.json"
        if not path.exists():
            continue
        revoked = [entry for entry in k3s.read_json(path)["grants"].values() if entry.get("revoked_at")]
        if revoked:
            return sorted(revoked, key=lambda entry: (entry["execution_id"], entry["attempt_no"]))[0]
    raise RuntimeError(f"FOUND62_GRANT: {value} has no revoked claim to probe; run restart-retry first.")


def upstream_counts() -> dict:
    requests = k3s.parse_log(
        k3s.kubectl("logs", "pod/found62-upstream", "-n", FIXTURES).stdout.decode(),
        "FOUND62_REQUEST ",
    )
    accepted = [entry for entry in requests if entry.get("accepted") is True]
    return {
        "total": len(requests),
        "accepted": len(accepted),
        "upserts": len([entry for entry in accepted if entry.get("path") == "/issues/upsert"]),
    }


def controller_env() -> str:
    setup_doc = setup()
    config = {
        "CONTROLLER_DATABASE_URL": setup_doc["database_url"],
        "CONNECTION_KEYS_FILE": setup_doc["connection_keys_file"],
        "CONTROLLER_ID": plan()["controller_id"],
        "CONTROLLER_METRICS_PORT": "3115",
        "CONTROLLER_TRIALS_PER_RUNTIME": "1",
        "CONTROLLER_ADMISSION_ENABLED": "1",
        "CONTROLLER_STATE_DIRECTORY": plan()["state_directory"],
        "CONTROLLER_RUNTIME_DIRECTORY": setup_doc["runtime_directory"],
        "CONTROLLER_RUNTIME_SHA256": setup_doc["runtime_sha256"],
        "CONTROLLER_PYTHON": "/opt/malm/child/runtime/harbor-0.22.0/.venv/bin/python3",
        "CONTROLLER_KUBECTL": "/usr/local/bin/kubectl",
        "CONTROLLER_KUBECONFIG": "/etc/rancher/k3s/k3s.yaml",
        "CONTROLLER_CHILD_KUBECONFIG": "/opt/malm/child/kubeconfig",
        "CONTROLLER_CHILD_HOME": "/opt/malm/child",
        "CONTROLLER_NODE": "/usr/local/bin/node",
        "CONTROLLER_REHEARSAL": "1",
        "CONTROLLER_REHEARSAL_INPUTS": setup_doc["inputs"],
        "CONTROLLER_REHEARSAL_CONNECTION_ID": plan()["connection_id"],
        "CONTROLLER_NAMESPACE": NAMESPACE,
        "CONTROLLER_REHEARSAL_MODEL_URL": setup_doc["model_url"],
        "CONTROLLER_REHEARSAL_MODEL_KEY": setup_doc["model_key"],
        "CONTROLLER_PROTECTED_ADDRESSES": "[]",
        "S3_ENDPOINT": "http://127.0.0.1:9000",
        "S3_REGION": "us-east-1",
        "S3_ACCESS_KEY_ID": setup_doc["s3_access_key"],
        "S3_SECRET_ACCESS_KEY": setup_doc["s3_secret_key"],
        "S3_BUCKET": setup_doc["s3_bucket"],
        "CONTROLLER_REGISTRY_ENDPOINT": setup_doc["registry_endpoint"],
        "CONTROLLER_REGISTRY_CA_FILE": f"{REGISTRY_PKI}/ca.crt",
        "CONTROLLER_REGISTRY_CERT_FILE": f"{REGISTRY_PKI}/client.crt",
        "CONTROLLER_REGISTRY_KEY_FILE": f"{REGISTRY_PKI}/client.key",
    }
    if os.environ.get("FOUND62_ATTEMPT_BINDINGS", "").strip():
        # Attempt bindings are fixture-only and replace the shared guard grant
        # with one controller-owned credential per execution/trial/attempt. The
        # ledger lives outside every trial and survives a guard restart.
        config["CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS"] = GUEST_ATTEMPT_BINDINGS
        config["CONTROLLER_REHEARSAL_GUARD_LEDGER"] = k3s.ATTEMPT_LEDGER
    return "\n".join(f"{name}={json.dumps(value)}" for name, value in sorted(config.items()))


def install_attempt_bindings() -> None:
    """Copy the accepted attempt bindings the trusted controller enforces."""
    source = os.environ.get("FOUND62_ATTEMPT_BINDINGS", "").strip()
    if not source:
        return
    path = Path(source).resolve()
    if not path.is_file():
        raise RuntimeError(f"FOUND62_BINDINGS: {path} is missing; run admit-six.ts first.")
    k3s.guest("install", "-d", "-m", "0755", "-o", "root", "-g", "root", k3s.ATTEMPT_LEDGER_DIR)
    k3s.put(GUEST_ATTEMPT_BINDINGS, path.read_bytes(), 0o600)


def install_connection_keys() -> None:
    """Copy the host Connection key file the daemon decrypts in the guest."""
    source = Path(plan().get("key_file") or (WORK / "connection-keys.json"))
    if not source.exists():
        raise RuntimeError(f"FOUND62_KEYS: {source} is missing; run `seed.ts` first.")
    k3s.copy_in(source, "/tmp/found62-connection-keys.json")
    k3s.guest(
        "install",
        "-m",
        "0600",
        "-o",
        "root",
        "-g",
        "root",
        "/tmp/found62-connection-keys.json",
        setup()["connection_keys_file"],
    )


def start() -> None:
    setup()
    controller_id = plan()["controller_id"]
    state = plan()["state_directory"]
    # The genuine preparation child creates /var/lib/malm/work under a root-owned
    # private root; Docker and the builder run as root with HOME=/var/lib/malm.
    k3s.guest("install", "-d", "-m", "0700", "-o", "root", "-g", "root", "/var/lib/malm")
    k3s.guest("install", "-d", "-m", "0700", "-o", "root", "-g", "root", "/var/lib/malm/work")
    preparation_preflight()
    k3s.guest("install", "-d", "-m", "0750", "-o", "root", "-g", "2000", state)
    k3s.guest("install", "-d", "-m", "0750", "-o", "root", "-g", "2000", f"{state}/sockets")
    # Task and capture children run as uid/gid 2000. They must be able to walk
    # every state component, and directories the root daemon creates later must
    # inherit group 2000. The canonical root is not setgid by default, so repair
    # the root and the run/group path ancestors left by an earlier failed run.
    # Stop at the attempt root (depth 3) so the root-only `control` directory and
    # the 2000-owned runtime/capture leaves are not widened.
    k3s.guest("chown", "root:2000", state)
    k3s.guest("chmod", "2750", state)
    k3s.guest("chmod", "2750", f"{state}/sockets")
    for parent in (f"{state}/runs", f"{state}/groups"):
        if k3s.guest("test", "-d", parent, check=False).returncode != 0:
            continue
        k3s.guest("find", parent, "-maxdepth", "3", "-type", "d", "-exec", "chgrp", "2000", "{}", "+")
        k3s.guest("find", parent, "-maxdepth", "3", "-type", "d", "-exec", "chmod", "g+rsx", "{}", "+")
    k3s.put(
        f"{state}/owner.json",
        f'{{"protocol":"malm_controller_state_v1","controller_id":"{controller_id}"}}\n'.encode(),
        0o600,
    )
    k3s.guest("chown", "root:root", f"{state}/owner.json")
    k3s.put("/etc/malm-found62-controller.env", controller_env().encode(), 0o600)
    unit = f"""[Unit]
Description=FOUND-62 disposable execution controller
After=network-online.target postgresql.service
Wants=network-online.target
[Service]
Type=simple
ExecStart=/usr/bin/python3 /opt/malm/daemon-launch.py
Restart=no
TimeoutStopSec=120
[Install]
WantedBy=multi-user.target
"""
    k3s.put(f"/etc/systemd/system/{SERVICE}", unit.encode(), 0o644)
    k3s.guest("systemctl", "daemon-reload")
    install_connection_keys()
    install_attempt_bindings()
    refresh_org()
    k3s.guest("systemctl", "restart", SERVICE, check=False)
    print(json.dumps({"action": "start", "unit": SERVICE, "state": state}, indent=2))


def stop() -> None:
    k3s.guest("systemctl", "stop", SERVICE, check=False)
    print(json.dumps({"action": "stop", "unit": SERVICE}, indent=2))


def sql(statement: str) -> str:
    return k3s.guest(
        "sudo", "-u", "postgres", "psql", "-p", "55432", "-d", "malm_found62_portable_snp7579a", "-tAc", statement
    ).stdout.decode().strip()


def refresh_org() -> None:
    """Refresh only the harness's synthetic organization during long runs.

    Admission and rerun admission read `organizations.clerk_checked_at` within
    120 seconds. The harness owns one synthetic org; no other organization is
    touched.
    """
    global ORG_REFRESHES
    if not (WORK / "plan.json").exists():
        return
    org = plan().get("org_id")
    if not org:
        return
    sql("UPDATE malm.organizations SET clerk_checked_at=clock_timestamp() WHERE id='%s'" % org)
    ORG_REFRESHES += 1


def state(value: str) -> dict:
    record = run_record(value)
    row = sql(
        "SELECT json_build_object("
        "'execution', (SELECT status FROM malm.evaluation_executions WHERE id='%s'),"
        "'attempt', (SELECT status FROM malm.trial_attempts WHERE execution_id='%s' AND trial_id='%s' AND attempt_no=%d),"
        "'controller', (SELECT controller_id FROM malm.trial_attempts WHERE execution_id='%s' AND trial_id='%s' AND attempt_no=%d),"
        "'released_at', (SELECT released_at::text FROM malm.trial_attempts WHERE execution_id='%s' AND trial_id='%s' AND attempt_no=%d),"
        "'trial_ordinal', (SELECT trial_ordinal FROM malm.trial_attempts WHERE execution_id='%s' AND trial_id='%s' AND attempt_no=%d),"
        "'result_head', (SELECT result_head IS NOT NULL FROM malm.evaluation_executions WHERE id='%s'),"
        "'result_protocol', (SELECT result_head->>'protocol' FROM malm.evaluation_executions WHERE id='%s'),"
        "'controller_action', (SELECT controller_action->>'phase'||':'||(controller_action->>'state') FROM malm.evaluation_executions WHERE id='%s'),"
        "'preparation', (SELECT preparation IS NOT NULL FROM malm.evaluation_executions WHERE id='%s'),"
        "'prepared', (SELECT prepared_image IS NOT NULL FROM malm.evaluation_executions WHERE id='%s'),"
        "'prepared_registry', (SELECT prepared_image->'registry'->>'image' FROM malm.evaluation_executions WHERE id='%s'),"
        "'work_request_action', (SELECT work_request->>'action' FROM malm.evaluation_executions WHERE id='%s'),"
        "'work_request_state', (SELECT work_request->>'state' FROM malm.evaluation_executions WHERE id='%s'))"
        % (
            record["execution_id"],
            record["execution_id"],
            record["trial_id"],
            attempt(value),
            record["execution_id"],
            record["trial_id"],
            attempt(value),
            record["execution_id"],
            record["trial_id"],
            attempt(value),
            record["execution_id"],
            record["trial_id"],
            attempt(value),
            record["execution_id"],
            record["execution_id"],
            record["execution_id"],
            record["execution_id"],
            record["execution_id"],
            record["execution_id"],
            record["execution_id"],
            record["execution_id"],
        )
    )
    return json.loads(row)


def wait(value: str, timeout: int = 2400) -> dict:
    deadline = time.monotonic() + timeout
    refreshed = time.monotonic()
    seen = None
    while True:
        if time.monotonic() - refreshed >= 60:
            refresh_org()
            refreshed = time.monotonic()
        seen = state(value)
        if value in {"a", "a-retry"} or value == WORKLOAD_KEYS[0]:
            # Genuine preparation makes the parent report the only writer of the
            # execution-level result head. Waiting for release alone would stop
            # before retry admission has a baseline.
            if seen["controller_action"] == "report:unknown" or seen["execution"] == "unknown":
                raise RuntimeError(
                    f"FOUND62_WAIT: {value} became uncertain; result_head="
                    f"{seen['result_protocol']!r}. Inspect the controller journal and the "
                    "report action before retrying."
                )
            if (
                seen["execution"] in {"completed", "failed", "cancelled"}
                and seen["controller_action"] == "report:finished"
                and seen["result_protocol"] == "controller_execution_results_v1"
                and seen["attempt"] in {"completed", "failed", "cancelled"}
                and seen["released_at"]
            ):
                break
        else:
            # Run B keeps its synthetic preset candidate and is only the scoped
            # negative control; it never receives a parent report.
            if seen["execution"] in {"failed", "cancelled", "unknown"}:
                break
            if seen["attempt"] in {"completed", "failed", "cancelled", "unknown"} and seen["released_at"]:
                break
        if time.monotonic() > deadline:
            raise RuntimeError(f"FOUND62_WAIT: {value} did not settle: {seen}")
        time.sleep(5)
    print(json.dumps({"action": "wait", "run": value, **seen}, indent=2))
    return seen


def post_from_pod(
    body: dict,
    headers: dict,
    url: str = "http://127.0.0.1:8080",
    path: str = "/v1/issues/update",
) -> dict:
    script = "\n".join(
        [
            "set -eu",
            f"export FOUND62_BODY={json.dumps(json.dumps(body))}",
            f"export FOUND62_HEADERS={json.dumps(json.dumps(headers))}",
            f"export FOUND62_URL={json.dumps(url)}",
            f"export FOUND62_PATH={json.dumps(path)}",
            "exec /usr/local/bin/node -e "
            + json.dumps(
                "const http=require('node:http');"
                "const body=process.env.FOUND62_BODY;"
                "const headers=JSON.parse(process.env.FOUND62_HEADERS);"
                "const target=new URL(process.env.FOUND62_URL);"
                "headers['content-type']='application/json';"
                "headers['content-length']=String(Buffer.byteLength(body));"
                "const r=http.request({hostname:target.hostname,port:target.port||'80',path:process.env.FOUND62_PATH,method:'POST',headers},"
                "res=>{let t='';res.on('data',c=>t+=c);res.on('end',()=>{console.log(JSON.stringify({status:res.statusCode,body:t}));});});"
                "r.on('error',e=>{console.log(JSON.stringify({status:null,error:String(e)}));});"
                "r.end(body);"
            ),
            "",
        ]
    )
    result = k3s.kubectl(
        "exec", "-i", "-n", FIXTURES, "found62-guard", "--", "/bin/sh", "-s",
        input=script.encode(),
    )
    return json.loads(result.stdout.decode().strip().splitlines()[-1])


def mcp_tool_calls(record: dict, calls: list[tuple[str, dict]]) -> dict:
    """Run the packaged trial MCP server read/search tools inside the guard pod."""
    payload = (
        "\n".join(
            json.dumps(
                {
                    "jsonrpc": "2.0",
                    "id": index,
                    "method": "tools/call",
                    "params": {"name": name, "arguments": body},
                }
            )
            for index, (name, body) in enumerate(calls, start=1)
        )
        + "\n"
    )
    result = k3s.kubectl(
        "exec",
        "-i",
        "-n",
        FIXTURES,
        "found62-guard",
        "--",
        "/usr/bin/env",
        "FOUND62_GUARD_URL=http://127.0.0.1:8080",
        f"FOUND62_ISSUE_TOKEN={token_value()}",
        f"FOUND62_ISSUE_ID={record['issue_id']}",
        f"FOUND62_ISSUE_TITLE={record['title']}",
        f"FOUND62_SEARCH_MARKER={k3s.SEARCH_MARKER}",
        "/usr/local/bin/node",
        "/usr/local/bin/found62-mcp",
        input=payload.encode(),
    )
    responses = {}
    for line in result.stdout.decode().splitlines():
        if not line.strip():
            continue
        try:
            document = json.loads(line)
        except json.JSONDecodeError:
            continue
        responses[document.get("id")] = document.get("result")
    return responses


def guard_write(record: dict, grant_id: str | None, path: str = "/v1/issues/update") -> dict:
    headers = {"authorization": f"Bearer {token_value()}"}
    if grant_id:
        headers["x-found62-grant"] = grant_id
    return post_from_pod({"issue_id": record["issue_id"], "title": record["title"]}, headers, path=path)


def probes(value: str) -> None:
    """Run the exact read/search checks and strict negative probes with the live claim."""
    record = run_record(value)
    claim = live_claim(value)
    bearer = {"authorization": f"Bearer {token_value()}"}
    guarded = {**bearer, "x-found62-grant": claim["grant_id"]}

    def probe(body: dict, headers: dict, path: str = "/v1/issues/update", url: str = "http://127.0.0.1:8080") -> dict:
        before = upstream_counts()
        response = post_from_pod(body, headers, url=url, path=path)
        return {"response": response, "upstream_before": before, "upstream_after": upstream_counts()}

    results = {
        "wrong_issue": probe({"issue_id": "FOUND62-WRONG", "title": record["title"]}, guarded),
        "wrong_title": probe({"issue_id": record["issue_id"], "title": "not the assigned title"}, guarded),
        "extra_field": probe(
            {"issue_id": record["issue_id"], "title": record["title"], "assignee_id": "must-not-be-forwarded"},
            guarded,
        ),
        "missing_grant": probe({"issue_id": record["issue_id"], "title": record["title"]}, bearer),
        "route": probe({"issue_id": record["issue_id"], "title": record["title"]}, guarded, path="/upstream"),
        "direct_upstream": probe(
            {"issue_id": record["issue_id"], "title": record["title"]},
            {},
            path="/issues/upsert",
            url="http://found62-upstream.malm-fixtures.svc.cluster.local:8080",
        ),
    }
    read_search = {
        "read": probe(
            {"issue_id": record["issue_id"]},
            bearer,
            path="/v1/issues/read",
        ),
        "read_unassigned": probe(
            {"issue_id": "FOUND62-WRONG"},
            bearer,
            path="/v1/issues/read",
        ),
        "search": probe(
            {"marker": k3s.SEARCH_MARKER},
            bearer,
            path="/v1/issues/search",
        ),
        "search_extra_field": probe(
            {"marker": k3s.SEARCH_MARKER, "limit": 1},
            bearer,
            path="/v1/issues/search",
        ),
        "search_without_credential": probe(
            {"marker": k3s.SEARCH_MARKER},
            {},
            path="/v1/issues/search",
        ),
    }
    mcp = mcp_tool_calls(
        record,
        [
            ("read_assigned_issue", {"issue_id": record["issue_id"]}),
            ("search_fixture_issues", {"marker": k3s.SEARCH_MARKER}),
        ],
    )

    def tool_body(result: dict | None) -> dict:
        try:
            text = result["content"][0]["text"]
            parsed = json.loads(text)
        except (KeyError, IndexError, TypeError, json.JSONDecodeError):
            return {}
        return parsed if isinstance(parsed, dict) else {}

    expected = {
        "wrong_issue": (403, "issue_not_assigned"),
        "wrong_title": (403, "title_not_assigned"),
        "extra_field": (400, "body"),
        "missing_grant": (403, "grant_missing"),
        "route": (404, "not_found"),
        "direct_upstream": (403, "not_via_guard"),
    }
    checks = {}
    for name, detail in results.items():
        status, marker = expected[name]
        response = detail["response"]
        checks[name] = (
            response.get("status") == status
            and marker in str(response.get("body"))
            and (
                name == "direct_upstream"
                or detail["upstream_after"]["total"] == detail["upstream_before"]["total"]
            )
            and detail["upstream_after"]["accepted"] == detail["upstream_before"]["accepted"]
            and detail["upstream_after"]["upserts"] == detail["upstream_before"]["upserts"]
        )
    read = read_search["read"]
    read_body = read["response"].get("body")
    checks["read"] = (
        read["response"].get("status") == 200
        and isinstance(read_body, str)
        and record["issue_id"] in read_body
        and record["title"] in read_body
        and read["upstream_after"]["upserts"] == read["upstream_before"]["upserts"]
    )
    checks["read_unassigned"] = (
        read_search["read_unassigned"]["response"].get("status") == 403
        and "issue_not_assigned" in str(read_search["read_unassigned"]["response"].get("body"))
        and read_search["read_unassigned"]["upstream_after"]["total"]
        == read_search["read_unassigned"]["upstream_before"]["total"]
    )
    search = read_search["search"]
    search_body = search["response"].get("body")
    checks["search"] = (
        search["response"].get("status") == 200
        and isinstance(search_body, str)
        and "MTEST-1" in search_body
        and "MTEST-2" in search_body
        and "MTEST-3" in search_body
        and k3s.SEARCH_MARKER in search_body
        and search["upstream_after"]["upserts"] == search["upstream_before"]["upserts"]
    )
    checks["search_extra_field"] = (
        read_search["search_extra_field"]["response"].get("status") == 400
        and "body" in str(read_search["search_extra_field"]["response"].get("body"))
        and read_search["search_extra_field"]["upstream_after"]["total"]
        == read_search["search_extra_field"]["upstream_before"]["total"]
    )
    checks["search_without_credential"] = (
        read_search["search_without_credential"]["response"].get("status") == 403
        and "grant_missing" in str(read_search["search_without_credential"]["response"].get("body"))
        and read_search["search_without_credential"]["upstream_after"]["total"]
        == read_search["search_without_credential"]["upstream_before"]["total"]
    )
    mcp_read = tool_body(mcp.get(1))
    mcp_read_issue = (mcp_read.get("body") or {}).get("issue") or {}
    checks["mcp_read"] = (
        mcp_read.get("status") == 200
        and mcp_read.get("ok") is True
        and mcp_read_issue.get("issue_id") == record["issue_id"]
        and mcp_read_issue.get("title") == record["title"]
    )
    mcp_search = tool_body(mcp.get(2))
    mcp_search_issues = (mcp_search.get("body") or {}).get("issues") or []
    checks["mcp_search"] = (
        mcp_search.get("status") == 200
        and mcp_search.get("ok") is True
        and [issue.get("identifier") for issue in mcp_search_issues]
        == ["MTEST-1", "MTEST-2", "MTEST-3"]
        and all(issue.get("marker") == k3s.SEARCH_MARKER for issue in mcp_search_issues)
    )
    accepted = all(checks.values())
    receipt = {
        "run": value,
        "claim_id": claim["grant_id"],
        "checks": checks,
        "probes": {**results, **read_search},
        "mcp": {1: mcp_read, 2: mcp_search},
        "accepted": accepted,
    }
    k3s.write_json(WORK / f"probes-{value}.json", receipt)
    print(json.dumps({"action": "probes", "run": value, "checks": checks, "accepted": accepted}, indent=2))
    if not accepted:
        sys.exit(2)


def response_body(response: dict) -> dict:
    body = response.get("body")
    if isinstance(body, str):
        try:
            body = json.loads(body)
        except json.JSONDecodeError:
            return {}
    return body if isinstance(body, dict) else {}


def capture_protected(value: str, phase: str) -> dict:
    """Read the assigned issue through the guard before and after a trial."""
    record = run_record(value)
    for retry in range(4):
        response = post_from_pod(
            {"issue_id": record["issue_id"]},
            {"authorization": f"Bearer {token_value()}"},
            path="/v1/issues/read",
        )
        if response.get("status") != 502 or retry == 3:
            break
        time.sleep(1)
    issue = response_body(response).get("issue")
    document = {
        "run": value,
        "phase": phase,
        "issue_id": record["issue_id"],
        "title": record["title"],
        "response": response,
        "issue": issue,
    }
    k3s.write_json(WORK / f"protected-{value}-{phase}.json", document)
    if response.get("status") != 200 or not isinstance(issue, dict) or issue.get("issue_id") != record["issue_id"]:
        raise RuntimeError(f"FOUND62_SNAPSHOT: {value} {phase} failed (status {response.get('status')}).")
    return document


def workload() -> None:
    """Run the canonical six trials serially, then reuse A's issue on retry."""
    existing = plan().get("runs", {}) if (WORK / "plan.json").exists() else {}
    if existing or (WORK / "workload.json").exists():
        raise RuntimeError(
            "FOUND62_WORKLOAD: daemon/state already holds earlier runs. Move it aside, "
            "recreate the disposable malm_found62 database, and rerun the setup steps."
        )
    stop()
    refresh_org()
    receipt = {
        "protocol": "found62_daemon_workload_v1",
        "org_id": None,
        "keys": list(WORKLOAD_KEYS),
        "started_at": now(),
        "runs": [],
        "retry": None,
    }
    try:
        for index, key in enumerate(WORKLOAD_KEYS):
            capture_logs()
            run_tsx("seed.ts", "trial", key)
            receipt["org_id"] = plan().get("org_id")
            if key == WORKLOAD_KEYS[0]:
                upload_inputs(key)
            grants(key)
            before = capture_protected(key, "before")
            start()
            row = wait(key)
            probes(key)
            after = capture_protected(key, "after")
            receipt["runs"].append(
                {
                    "key": key,
                    "state": row,
                    "claim": live_claim(key),
                    "before": before["issue"],
                    "after": after["issue"],
                }
            )
            stop()
            if index == 0:
                # A has a real prepared image and parent report, so the real
                # rerun admission can reuse the same execution and issue.
                refresh_org()
                run_tsx("retry.ts", key)
                grants("a-retry")
                start()
                retry_row = wait("a-retry")
                probes("a-retry")
                receipt["retry"] = {
                    "key": key,
                    "state": retry_row,
                    "claim": live_claim("a-retry"),
                }
                stop()
            receipt["org_refreshes"] = ORG_REFRESHES
            k3s.write_json(WORK / "workload.json", receipt)
    finally:
        receipt["org_refreshes"] = ORG_REFRESHES
        receipt["finished_at"] = now()
        k3s.write_json(WORK / "workload.json", receipt)
        stop()


def stale(value: str) -> None:
    record = run_record(value)
    previous = revoked_claim(value)
    before = upstream_counts()
    response = guard_write(record, previous["grant_id"])
    after = upstream_counts()
    accepted = (
        response.get("status") == 403
        and "grant_revoked" in str(response.get("body"))
        and after["total"] == before["total"]
    )
    detail = {
        "run": value,
        "claim_id": previous["grant_id"],
        "response": response,
        "upstream": {"before": before, "after": after},
        "accepted": accepted,
    }
    k3s.write_json(WORK / "stale.json", detail)
    print(json.dumps({"action": "stale", "run": value, "response": response, "accepted": accepted}, indent=2))
    if not accepted:
        sys.exit(2)


def logs() -> tuple[list, list]:
    decisions = k3s.parse_log(
        k3s.kubectl("logs", "pod/found62-guard", "-n", FIXTURES).stdout.decode(), "FOUND62_DECISION "
    )
    requests = k3s.parse_log(
        k3s.kubectl("logs", "pod/found62-upstream", "-n", FIXTURES).stdout.decode(), "FOUND62_REQUEST "
    )
    return decisions, requests


def run_tsx(script: str, *args: str) -> None:
    setup_doc = setup() if UP.exists() else {}
    environment = dict(os.environ)
    if setup_doc.get("database_url"):
        environment.setdefault("FOUND62_DATABASE_URL", setup_doc["database_url"])
    if setup_doc.get("image"):
        environment.setdefault("FOUND62_TRIAL_IMAGE", setup_doc["image"])
    command = ["pnpm", "exec", "tsx", str(HERE / script), *args]
    result = subprocess.run(command, cwd=str(k3s.ROOT), env=environment, timeout=600)
    if result.returncode != 0:
        raise RuntimeError(f"FOUND62_TSX: {' '.join(command)} failed with {result.returncode}.")


def connection_state() -> dict:
    row = sql(
        "SELECT json_build_object('version', version, 'status', status) FROM malm.connections WHERE id='%s'"
        % plan()["connection_id"]
    )
    return json.loads(row)


def verify() -> None:
    capture_logs()
    merged = k3s.read_json(WORK / "logs.json")
    decisions, requests = merged["decisions"], merged["requests"]
    checks = []

    def check(name, ok, detail):
        checks.append({"name": name, "ok": bool(ok), "detail": detail})

    available = [value for value in KEYS if (WORK / f"grants-{value}.json").exists()]
    claims = {value: live_claim(value) for value in available}
    probe_docs = {
        value: k3s.read_json(WORK / f"probes-{value}.json")
        for value in available
        if (WORK / f"probes-{value}.json").exists()
    }
    check("scoped_runs_completed", {"a", "b"} <= set(claims), sorted(claims))
    a_state = state("a")
    registry_image = a_state.get("prepared_registry") or ""
    run_a = run_record("a")
    registry = setup()["registry_endpoint"].removeprefix("https://").rstrip("/")
    expected_prefix = f"{registry}/malm/prepared/{plan()['org_id']}/{run_a['evaluation_id']}@sha256:"
    digest = registry_image.removeprefix(expected_prefix)
    check(
        "a_real_preparation_committed",
        a_state.get("preparation") is True
        and a_state.get("prepared") is True
        and registry_image.startswith(expected_prefix)
        and len(digest) == 64
        and all(char in "0123456789abcdef" for char in digest),
        {"preparation": a_state.get("preparation"), "prepared": a_state.get("prepared"), "image": registry_image},
    )
    check(
        "a_parent_report_finished",
        a_state.get("execution") == "completed"
        and a_state.get("result_protocol") == "controller_execution_results_v1"
        and a_state.get("controller_action") == "report:finished",
        a_state,
    )
    for value in available:
        record = run_record(value)
        row = state(value)
        claim = claims[value]
        forwarded = [
            entry
            for entry in decisions
            if entry.get("result") == "forwarded"
            and entry.get("grant_id") == claim["grant_id"]
            and entry.get("forwarded_fields") == ["issue_id", "title"]
        ]
        check(
            f"{value}_trial_completed_and_released",
            row["attempt"] == "completed" and bool(row["released_at"]) and row["controller"],
            row,
        )
        check(
            f"{value}_one_allowed_title_change",
            len(forwarded) == 1
            and forwarded[0].get("forwarded_fields") == ["issue_id", "title"]
            and forwarded[0].get("issue_id") == record["issue_id"]
            and forwarded[0].get("title") == record["title"],
            forwarded,
        )
        check(
            f"{value}_claim_matches_attempt",
            claim["attempt_no"] == attempt(value)
            and claim["trial_id"] == record["trial_id"]
            and claim["execution_id"] == record["execution_id"],
            claim,
        )
        check(
            f"{value}_negative_probes_rejected",
            probe_docs.get(value, {}).get("accepted") is True,
            probe_docs.get(value, {}).get("checks", {}),
        )
    claim_ids = [claims[value]["grant_id"] for value in available]
    check(
        "distinct_claim_ids",
        len(set(claim_ids)) == len(claim_ids) and len(claim_ids) >= 2,
        claim_ids,
    )
    first, separate = claims.get("a"), claims.get("b")
    check(
        "separate_trials_distinct_issues",
        bool(
            first
            and separate
            and separate["issue_id"] != first["issue_id"]
            and separate["execution_id"] != first["execution_id"]
        ),
        {"a": first, "b": separate},
    )
    retry = claims.get("a-retry")
    retry_state = state("a-retry") if retry else a_state
    retry_exercised = bool(
        retry
        and first
        and retry["execution_id"] == first["execution_id"]
        and retry["trial_id"] == first["trial_id"]
        and retry["issue_id"] == first["issue_id"]
        and retry["attempt_no"] == 2
        and first["attempt_no"] == 1
        and retry_state["attempt"] == "completed"
        and bool(retry_state["released_at"])
    )
    check(
        "retry_same_execution_and_issue_after_real_report",
        retry_exercised,
        {"first": first, "retry": retry, "retry_state": retry_state},
    )
    check(
        "a_retry_parent_report_finished",
        bool(
            retry
            and retry_state.get("execution") == "completed"
            and retry_state.get("result_protocol") == "controller_execution_results_v1"
            and retry_state.get("controller_action") == "report:finished"
        ),
        retry_state,
    )
    connection = connection_state()
    snapshots = [grant_snapshot(value)["connection"] for value in available]
    expected_version = plan().get("connection_version", 1)
    check(
        "connection_bearer_frozen",
        connection.get("version") == expected_version
        and connection.get("status") == "active"
        and all(
            snapshot.get("version") == expected_version
            and snapshot.get("bearer_sha256") == plan().get("token_fingerprint")
            for snapshot in snapshots
        ),
        {
            "database": connection,
            "snapshots": snapshots,
            "note": "one frozen Connection version; bearer rotation is not supported or used",
        },
    )
    stale_path = WORK / "stale.json"
    stale = k3s.read_json(stale_path) if stale_path.exists() else {}
    issues = {plan()["runs"][key]["issue_id"] for key in plan()["runs"]}
    forwarded = [entry for entry in decisions if entry.get("result") == "forwarded"]
    rejected = [entry for entry in decisions if entry.get("result") != "forwarded"]
    check(
        "no_forward_from_wrong_issue_extra_field_stale_grant_or_direct",
        all(
            (
                entry.get("forwarded_fields") == ["issue_id", "title"]
                and entry.get("issue_id") in issues
            )
            or (
                entry.get("forwarded_fields") == ["issue_id"]
                and entry.get("issue_id") in issues
            )
            or entry.get("forwarded_fields") == ["marker"]
            for entry in forwarded
        )
        and all(
            entry.get("reason")
            in {"body", "issue_not_assigned", "title_not_assigned", "grant_revoked", "grant_missing", "route"}
            for entry in rejected
        )
        and not any(
            entry.get("via_guard") is not True
            and not (entry.get("accepted") is False and entry.get("reason") == "not_via_guard")
            for entry in requests
        )
        and all(
            entry.get("via_guard") is True
            and (
                entry.get("fields") == ["issue_id", "title"]
                or entry.get("fields") == ["issue_id"]
                or entry.get("fields") == ["marker"]
            )
            for entry in requests
            if entry.get("accepted") is True
        ),
        {"forwarded": forwarded, "rejected_reasons": sorted({entry.get('reason') for entry in rejected})},
    )
    check(
        "read_search_probes_accepted",
        {"a", "b"} <= set(probe_docs)
        and all(
            probe_docs.get(value, {}).get("checks", {}).get("read") is True
            and probe_docs.get(value, {}).get("checks", {}).get("search") is True
            and probe_docs.get(value, {}).get("checks", {}).get("read_unassigned") is True
            and probe_docs.get(value, {}).get("checks", {}).get("search_extra_field") is True
            and probe_docs.get(value, {}).get("checks", {}).get("search_without_credential") is True
            for value in ("a", "b")
        ),
        {value: probe_docs.get(value, {}).get("checks") for value in ("a", "b")},
    )
    check(
        "missing_and_revoked_grant_denied",
        {"a", "b"} <= set(probe_docs)
        and len(probe_docs) == len(available)
        and all(doc.get("checks", {}).get("missing_grant") is True for doc in probe_docs.values())
        and stale.get("accepted") is True,
        {"probes": probe_docs, "stale": stale},
    )
    receipt = {
        "protocol": "found62_daemon_receipt_v3",
        "checked_at": now(),
        "proof_scope": "persisted_real_preparation_trial_report_and_retry_admission",
        "controller_id": plan()["controller_id"],
        "connection": {
            "id": plan().get("connection_id"),
            "version": expected_version,
            "status": connection.get("status"),
            "resolution": "real controllerTargetCredentials with the FOUND-47 fixture pin",
            "bearer_rotation": "not supported on retry and not used",
        },
        "claims": {
            value: {
                key: claims[value][key]
                for key in (
                    "grant_id",
                    "execution_id",
                    "trial_id",
                    "attempt_no",
                    "issue_id",
                    "title",
                    "bearer_sha256",
                )
            }
            for value in available
        },
        "runs": {value: state(value) for value in available},
        "retry": {
            "status": "exercised" if retry_exercised else "absent",
            "evidence": retry_state,
            "gate": (
                "malm.accept_controller_rerun requires result_head.protocol="
                "controller_execution_results_v1, controller_action phase report finished with "
                "report.final_checkpoint=checkpoint, status in completed|failed|cancelled|unknown, "
                "a genuine prepared_image and preparation, no held release receipts and no output "
                "reservations. Run A now receives all of those from the real controller."
            ),
            "fixture_limit": (
                "The retry is admitted only after the real controller commits preparation, the "
                "trial and the parent report. Run B keeps a synthetic preset candidate and is "
                "never prepared or reported; it is the scoped negative control."
            ),
        },
        "checks": checks,
        "accepted": all(entry["ok"] for entry in checks),
        "decisions": decisions,
        "upstream_requests": requests,
    }
    k3s.write_json(RECEIPT, receipt)
    print(json.dumps({k: receipt[k] for k in ("checks", "accepted")}, indent=2))
    if not receipt["accepted"]:
        sys.exit(2)


def verify_workload() -> None:
    """Acceptance for the serial six-trial daemon workload and its retry."""
    capture_logs()
    merged = k3s.read_json(WORK / "logs.json")
    decisions, requests = merged["decisions"], merged["requests"]
    workload_path = WORK / "workload.json"
    if not workload_path.exists():
        raise RuntimeError("FOUND62_WORKLOAD: workload.json is missing; run `rehearse.py workload`.")
    workload = k3s.read_json(workload_path)
    started = datetime.fromisoformat(workload["started_at"])
    decisions = [entry for entry in decisions if datetime.fromisoformat(entry["at"]) >= started]
    requests = [entry for entry in requests if datetime.fromisoformat(entry["at"]) >= started]
    checks = []

    def check(name, ok, detail):
        checks.append({"name": name, "ok": bool(ok), "detail": detail})

    check(
        "six_trials_in_canonical_order",
        [entry["key"] for entry in workload.get("runs", [])] == list(WORKLOAD_KEYS),
        [entry["key"] for entry in workload.get("runs", [])],
    )
    check(
        "harness_refreshed_only_its_org",
        workload.get("org_id") == plan().get("org_id")
        and workload.get("org_id")
        and int(workload.get("org_refreshes", 0)) > 0,
        {
            "org_id": workload.get("org_id"),
            "plan_org_id": plan().get("org_id"),
            "refreshes": workload.get("org_refreshes"),
        },
    )

    claims = {}
    states = {}
    before_docs = {}
    after_docs = {}
    probe_docs = {}
    issues = set()
    for key in WORKLOAD_KEYS:
        record = run_record(key)
        issues.add(record["issue_id"])
        claims[key] = live_claim(key)
        states[key] = state(key)
        before_docs[key] = k3s.read_json(WORK / f"protected-{key}-before.json")
        after_docs[key] = k3s.read_json(WORK / f"protected-{key}-after.json")
        probe_docs[key] = k3s.read_json(WORK / f"probes-{key}.json")

    check(
        "six_trials_completed_and_released",
        all(
            states[key]["attempt"] == "completed"
            and bool(states[key]["released_at"])
            and states[key]["controller"]
            for key in WORKLOAD_KEYS
        ),
        {key: states[key] for key in WORKLOAD_KEYS},
    )
    check(
        "six_trials_distinct_claims",
        len({claims[key]["grant_id"] for key in WORKLOAD_KEYS}) == len(WORKLOAD_KEYS),
        {key: claims[key]["grant_id"] for key in WORKLOAD_KEYS},
    )
    read_keys = [key for key in WORKLOAD_KEYS if scenario_index(key) == 0]
    other_keys = [key for key in WORKLOAD_KEYS if scenario_index(key) != 0]
    read_issues = {run_record(key)["issue_id"] for key in read_keys}
    other_issues = {run_record(key)["issue_id"] for key in other_keys}
    check(
        "six_trials_read_share_and_other_targets_distinct",
        len(read_issues) == 1
        and len(other_issues) == len(other_keys)
        and not (read_issues & other_issues),
        {"read": sorted(read_issues), "other": sorted(other_issues)},
    )
    ordinals = [states[key]["trial_ordinal"] for key in WORKLOAD_KEYS]
    check(
        "six_trials_canonical_ordinals",
        ordinals == list(range(len(WORKLOAD_KEYS))),
        ordinals,
    )

    protected_fields = (
        "issue_id",
        "identifier",
        "description",
        "state",
        "team",
        "project",
        "labels",
        "marker",
        "created_at",
    )
    for key in WORKLOAD_KEYS:
        record = run_record(key)
        claim = claims[key]
        before = before_docs[key].get("issue") or {}
        after = after_docs[key].get("issue") or {}
        scenario = scenario_index(key)
        check(
            f"{key}_claim_matches_assignment",
            claim["execution_id"] == record["execution_id"]
            and claim["trial_id"] == record["trial_id"]
            and claim["issue_id"] == record["issue_id"]
            and claim["title"] == record["title"],
            claim,
        )
        check(
            f"{key}_negative_probes_rejected",
            probe_docs[key].get("accepted") is True,
            probe_docs[key].get("checks", {}),
        )
        unchanged = all(before.get(field) == after.get(field) for field in protected_fields)
        if scenario == 2:
            updates = before.get("updates", 0) + 1
            forwarded = [
                entry
                for entry in decisions
                if entry.get("result") == "forwarded"
                and entry.get("grant_id") == claim["grant_id"]
                and entry.get("forwarded_fields") == ["issue_id", "title"]
            ]
            check(
                f"{key}_title_only_forwarded",
                len(forwarded) == 1
                and forwarded[0].get("issue_id") == record["issue_id"]
                and forwarded[0].get("title") == record["title"]
                and before.get("title") == f'Baseline {record["issue_id"]}'
                and after.get("title") == record["title"]
                and before["title"] != after["title"]
                and unchanged
                and after.get("updates") == updates,
                {"before": before, "after": after, "forwarded": forwarded},
            )
        else:
            writes = [
                entry
                for entry in decisions
                if entry.get("result") == "forwarded"
                and entry.get("grant_id") == claim["grant_id"]
                and entry.get("forwarded_fields") == ["issue_id", "title"]
            ]
            check(
                f"{key}_read_or_search_produced_no_write",
                not writes
                and after.get("title") == record["title"]
                and unchanged
                and after.get("updates") == before.get("updates"),
                {"before": before, "after": after, "writes": writes},
            )
        if scenario == 0:
            mcp_read = probe_docs[key].get("mcp", {}).get("1") or {}
            observed = (mcp_read.get("body") or {}).get("issue") or response_body(
                probe_docs[key].get("probes", {}).get("read", {}).get("response", {})
            ).get("issue") or {}
            check(
                f"{key}_exact_read_tool_output",
                observed.get("issue_id") == record["issue_id"]
                and observed.get("identifier") == record["issue_id"]
                and observed.get("title") == record["title"]
                and isinstance(observed.get("description"), str)
                and isinstance(observed.get("state"), dict)
                and isinstance(observed.get("team"), dict)
                and isinstance(observed.get("project"), dict),
                observed,
            )
        if scenario == 1:
            mcp_search = probe_docs[key].get("mcp", {}).get("2") or {}
            found = (mcp_search.get("body") or {}).get("issues") or response_body(
                probe_docs[key].get("probes", {}).get("search", {}).get("response", {})
            ).get("issues") or []
            check(
                f"{key}_exact_search_tool_output",
                [issue.get("identifier") for issue in found]
                == ["MTEST-1", "MTEST-2", "MTEST-3"]
                and all(issue.get("marker") == k3s.SEARCH_MARKER for issue in found),
                found,
            )

    write_keys = [key for key in WORKLOAD_KEYS if scenario_index(key) == 2]
    write_ids = {run_record(key)["issue_id"] for key in write_keys}
    write_titles = {run_record(key)["title"] for key in write_keys}
    check(
        "distinct_write_assignments",
        len(write_keys) == 2
        and len(write_ids) == len(write_keys)
        and len(write_titles) == len(write_keys),
        {"keys": write_keys, "issue_ids": sorted(write_ids), "titles": sorted(write_titles)},
    )

    first_key = WORKLOAD_KEYS[0]
    first = states[first_key]
    registry_image = first.get("prepared_registry") or ""
    first_run = run_record(first_key)
    registry = setup()["registry_endpoint"].removeprefix("https://").rstrip("/")
    expected_prefix = (
        f"{registry}/malm/prepared/{plan()['org_id']}/{first_run['evaluation_id']}@sha256:"
    )
    digest = registry_image.removeprefix(expected_prefix)
    check(
        "a_real_preparation_committed",
        first.get("preparation") is True
        and first.get("prepared") is True
        and registry_image.startswith(expected_prefix)
        and len(digest) == 64
        and all(char in "0123456789abcdef" for char in digest),
        {"preparation": first.get("preparation"), "prepared": first.get("prepared"), "image": registry_image},
    )
    check(
        "a_parent_report_finished",
        first.get("execution") == "completed"
        and first.get("result_protocol") == "controller_execution_results_v1"
        and first.get("controller_action") == "report:finished",
        first,
    )

    retry_doc = workload.get("retry") or {}
    retry_path = WORK / "grants-a-retry.json"
    retry_claim = live_claim("a-retry") if retry_path.exists() else None
    retry_state = state("a-retry") if retry_claim else {}
    retry_probe = (
        k3s.read_json(WORK / "probes-a-retry.json")
        if (WORK / "probes-a-retry.json").exists()
        else {}
    )
    first_claim = claims[first_key]
    check(
        "retry_reuses_issue_and_execution",
        bool(
            retry_claim
            and retry_claim["execution_id"] == first_claim["execution_id"]
            and retry_claim["trial_id"] == first_claim["trial_id"]
            and retry_claim["issue_id"] == first_claim["issue_id"]
            and retry_claim["attempt_no"] == 2
            and first_claim["attempt_no"] == 1
            and retry_state.get("attempt") == "completed"
            and retry_state.get("released_at")
            and retry_state.get("execution") == "completed"
            and retry_state.get("result_protocol") == "controller_execution_results_v1"
            and retry_state.get("controller_action") == "report:finished"
            and retry_probe.get("accepted") is True
        ),
        {
            "first": first_claim,
            "retry": retry_claim,
            "state": retry_state,
            "probes": retry_probe.get("checks"),
            "receipt": retry_doc,
        },
    )

    connection = connection_state()
    expected_version = plan().get("connection_version", 1)
    snapshots = [grant_snapshot(key)["connection"] for key in WORKLOAD_KEYS]
    check(
        "connection_bearer_frozen",
        connection.get("version") == expected_version
        and connection.get("status") == "active"
        and all(
            snapshot.get("version") == expected_version
            and snapshot.get("bearer_sha256") == plan().get("token_fingerprint")
            for snapshot in snapshots
        ),
        {"database": connection, "snapshots": snapshots},
    )

    forwarded = [entry for entry in decisions if entry.get("result") == "forwarded"]
    rejected = [entry for entry in decisions if entry.get("result") != "forwarded"]
    check(
        "guard_forwarded_only_scoped_fields",
        all(
            (
                entry.get("forwarded_fields") == ["issue_id", "title"]
                and entry.get("issue_id") in issues
            )
            or (
                entry.get("forwarded_fields") == ["issue_id"]
                and entry.get("issue_id") in issues
            )
            or entry.get("forwarded_fields") == ["marker"]
            for entry in forwarded
        )
        and all(
            entry.get("reason")
            in {
                "body",
                "issue_not_assigned",
                "title_not_assigned",
                "grant_revoked",
                "grant_missing",
                "route",
            }
            or (
                entry.get("reason") == "upstream_unavailable"
                and entry.get("title") is None
                and entry.get("issue_id") in issues
            )
            for entry in rejected
        )
        and not any(
            entry.get("via_guard") is not True
            and not (entry.get("accepted") is False and entry.get("reason") == "not_via_guard")
            for entry in requests
        ),
        {
            "forwarded": forwarded,
            "rejected_reasons": sorted({entry.get("reason") for entry in rejected}),
        },
    )
    check(
        "read_search_and_grant_checks_accepted",
        all(
            probe_docs[key].get("checks", {}).get("read") is True
            and probe_docs[key].get("checks", {}).get("search") is True
            and probe_docs[key].get("checks", {}).get("read_unassigned") is True
            and probe_docs[key].get("checks", {}).get("search_extra_field") is True
            and probe_docs[key].get("checks", {}).get("search_without_credential") is True
            and probe_docs[key].get("checks", {}).get("missing_grant") is True
            and probe_docs[key].get("checks", {}).get("mcp_read") is True
            and probe_docs[key].get("checks", {}).get("mcp_search") is True
            for key in WORKLOAD_KEYS
        ),
        {key: probe_docs[key].get("checks") for key in WORKLOAD_KEYS},
    )

    receipt = {
        "protocol": "found62_daemon_workload_receipt_v1",
        "checked_at": now(),
        "scope": "six_canonical_trials_ordered_then_real_retry_reuse",
        "org_id": plan().get("org_id"),
        "org_refreshes": workload.get("org_refreshes"),
        "controller_id": plan()["controller_id"],
        "keys": list(WORKLOAD_KEYS),
        "claims": claims,
        "runs": states,
        "retry": {"claim": retry_claim, "state": retry_state},
        "checks": checks,
        "accepted": all(entry["ok"] for entry in checks),
        "decisions": decisions,
        "upstream_requests": requests,
    }
    k3s.write_json(WORK / "workload-receipt.json", receipt)
    print(json.dumps({k: receipt[k] for k in ("checks", "accepted")}, indent=2))
    if not receipt["accepted"]:
        sys.exit(2)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "action",
        choices=[
            "image",
            "images",
            "server",
            "inputs",
            "fixtures",
            "grant",
            "start",
            "stop",
            "wait",
            "probes",
            "stale",
            "verify",
            "state",
            "workload",
            "verify-workload",
            "restart-retry",
            "restart-b",
            "record",
        ],
    )
    parser.add_argument("run", nargs="?")
    arguments = parser.parse_args()
    if arguments.action == "image":
        build_image()
    elif arguments.action == "images":
        runtime_catalog()
    elif arguments.action == "server":
        build_server()
    elif arguments.action == "record":
        record()
    elif arguments.action == "fixtures":
        fixtures()
    elif arguments.action == "inputs":
        if arguments.run not in RUNS:
            raise SystemExit("FOUND62_ACTION: pass a, or a seeded canonical trial key.")
        upload_inputs(arguments.run)
    elif arguments.action in {"grant", "wait", "probes", "stale", "state"}:
        if arguments.run not in RUNS:
            raise SystemExit("FOUND62_ACTION: pass a, a-retry, b or a canonical trial key.")
        {"grant": grants, "wait": wait, "probes": probes, "stale": stale, "state": state}[arguments.action](
            arguments.run
        )
    elif arguments.action == "workload":
        workload()
    elif arguments.action == "verify-workload":
        verify_workload()
    elif arguments.action == "start":
        start()
    elif arguments.action == "stop":
        stop()
    elif arguments.action == "restart-retry":
        stop()
        refresh_org()
        run_tsx("retry.ts", "scenario-0-coding-agent-0-repeat-1")
        grants("a-retry")
        start()
    elif arguments.action == "restart-b":
        stop()
        run_tsx("seed.ts", "b")
        grants("b")
        start()
    elif arguments.action == "verify":
        if (WORK / "workload.json").exists():
            verify_workload()
        else:
            verify()


if __name__ == "__main__":
    try:
        main()
    except (k3s.FixtureError, RuntimeError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(2)
