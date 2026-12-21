#!/usr/bin/env python3
"""FOUND-62 disposable k3s placement rehearsal, synthetic-only copy.

This fixture connects the real Malm controller placement path to the strict
FOUND-62 fake guard and then proves, from inside the launched pod, that the
guard call succeeds and the direct upstream call does not.

Real pieces it invokes:
  apps/evals/src/execution/kubernetes/kubernetes-control.py
    -> harbor-kubernetes-environment.py KubernetesEnvironment._place
    -> real restricted-namespace, default-deny, pod, PVC, and fixture egress rule
  apps/evals/src/execution/harbor/harbor-kubernetes-environment.py
  infra/kubernetes/trials/malm-kubernetes-trial-v1 (the trial AppArmor profile)

The cluster is one disposable Lima Ubuntu VM running k3s. It is private to this
fixture through its own LIMA_HOME. Every action reads no credential, no FOUND-62
database and no hosted service; the guard, upstream, token, issue ID and title
are synthetic.

This is a derived, synthetic-only copy of the private rehearsal source. The live
and credentialed actions, the live adapter, the Linear egress allowlist and the
real MTEST team/project identifiers were removed before publication. The
synthetic helpers remain because daemon/rehearse.py and fixtures-six.py import
this module.

Usage, from the repository root:
  rtk proxy python3 .local/factory/found62/k3s/rehearse.py up
  rtk proxy python3 .local/factory/found62/k3s/rehearse.py run
  rtk proxy python3 .local/factory/found62/k3s/rehearse.py verify
  rtk proxy python3 .local/factory/found62/k3s/rehearse.py down
  rtk proxy python3 .local/factory/found62/k3s/rehearse.py all

`run --keep` retains the trial pod for inspection. `up` is idempotent.
"""

import argparse
import hashlib
import json
import os
import platform
import re
import secrets
import shlex
import shutil
import subprocess
import sys
import time
import urllib.request
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
LOCAL = HERE.parent
ROOT = HERE.parents[3]
STATE = LOCAL / "state"
CACHE = HERE / "cache"
FIXTURE_ID = hashlib.sha256(os.fsencode(HERE)).hexdigest()[:10]
LIMA_HOME = Path("/tmp/malm62-501-3b99246bb9")
UP_FILE = STATE / "k3s-up.json"
RECEIPT_FILE = STATE / "k3s-receipt.json"

VM = "malm-found62-k3s"
NAMESPACE = "malm-rehearsal"
FIXTURES = "malm-fixtures"
STORAGE_CLASS = "malm-trial-disk"
TRIAL_ID = "scenario-0-coding-agent-0-repeat-1"
SEARCH_MARKER = "malm-found62-fixture"
DECOY_MARKER = "malm-found63-decoy"
IMAGE_TAG = "found62-trial:local"
K3S_VERSION = "v1.37.1+k3s1"
UBUNTU_IMAGE_URL = "https://cloud-images.ubuntu.com/releases/noble/release-20260321/ubuntu-24.04-server-cloudimg-arm64.img"
UBUNTU_IMAGE_DIGEST = "sha256:1ea801e659d2f5035ac294e0faab0aac9b6ba66753df933ba5c7beab0c689bd0"
K3S_URL = f"https://github.com/k3s-io/k3s/releases/download/{K3S_VERSION}/k3s-arm64"
K3S_SHA256 = "a1561ca4aef8b99f5588a840d4468ac39c8c1cd92470bbcb9634823fa221741a"
CONTROL = "/opt/found62/eval-runtime/execution/kubernetes/kubernetes-control.py"
ADAPTER = "/opt/found62/eval-runtime/execution/harbor/harbor-kubernetes-environment.py"
PYTHON = "/opt/found62/venv/bin/python"
GUARD_STATE = "found62-guard-state"
ATTEMPT_LEDGER_DIR = "/var/lib/malm-found62/guard"
ATTEMPT_LEDGER = f"{ATTEMPT_LEDGER_DIR}/assignments.json"
DEFAULT_UPSTREAM_ORIGIN = "http://found62-upstream.malm-fixtures.svc.cluster.local:8080"

WRITER = (
    "import pathlib,sys;"
    "p=pathlib.Path(sys.argv[1]);"
    "p.parent.mkdir(parents=True,exist_ok=True);"
    "t=p.with_name(p.name+'.tmp');"
    "t.write_bytes(sys.stdin.buffer.read());"
    "t.chmod(int(sys.argv[2]));"
    "t.replace(p)"
)


class FixtureError(RuntimeError):
    pass


def now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def sha256(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def write_json(path: Path, value: object, mode: int = 0o600) -> None:
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temporary = path.with_name(f"{path.name}.{uuid.uuid4()}.tmp")
    temporary.write_text(f"{json.dumps(value, indent=2)}\n")
    temporary.chmod(mode)
    temporary.replace(path)


def read_json(path: Path) -> object:
    return json.loads(path.read_text())


def run(args, input=None, timeout=900, check=True):
    values = dict(os.environ)
    values["LIMA_HOME"] = str(LIMA_HOME)
    values.pop("KUBECONFIG", None)
    result = subprocess.run(
        [str(argument) for argument in args],
        input=input,
        capture_output=True,
        timeout=timeout,
        env=values,
    )
    if check and result.returncode != 0:
        detail = (result.stderr or result.stdout).decode(errors="replace")[-3000:]
        raise FixtureError(f"{args[0]} failed ({result.returncode}): {detail}")
    return result


def limactl(*args, input=None, timeout=900, check=True):
    LIMA_HOME.mkdir(mode=0o700, exist_ok=True)
    if LIMA_HOME.is_symlink() or LIMA_HOME.stat().st_uid != os.getuid():
        raise FixtureError(f"Unsafe Lima home: {LIMA_HOME}")
    return run(["limactl", *args], input=input, timeout=timeout, check=check)


def guest(*args, input=None, timeout=900, check=True):
    return limactl(
        "shell",
        "--workdir=/tmp",
        VM,
        "sudo",
        "-H",
        "--",
        *args,
        input=input,
        timeout=timeout,
        check=check,
    )


def kubectl(*args, input=None, timeout=300, check=True):
    return guest(
        "k3s",
        "kubectl",
        "--kubeconfig=/etc/rancher/k3s/k3s.yaml",
        *args,
        input=input,
        timeout=timeout,
        check=check,
    )


def kubectl_json(*args):
    return json.loads(kubectl(*args).stdout)


def apply(object_: dict) -> None:
    kubectl("apply", "-f", "-", input=json.dumps(object_).encode())


def put(path: str, body: bytes, mode: int = 0o600) -> None:
    guest("python3", "-c", WRITER, path, str(mode), input=body)


def copy_in(source: Path, remote: str) -> None:
    result = limactl("copy", str(source), f"{VM}:{remote}", check=False, timeout=1800)
    if result.returncode == 0:
        return
    put(remote, source.read_bytes(), 0o600)


def download(url: str, target: Path, digest: str) -> Path:
    if target.exists():
        if hashlib.sha256(target.read_bytes()).hexdigest() == digest:
            return target
    target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temporary = target.with_name(f"{target.name}.{uuid.uuid4()}.tmp")
    with urllib.request.urlopen(url, timeout=120) as response, temporary.open("wb") as output:
        shutil.copyfileobj(response, output)
    actual = hashlib.sha256(temporary.read_bytes()).hexdigest()
    if actual != digest:
        temporary.unlink(missing_ok=True)
        raise FixtureError(f"FOUND62_DOWNLOAD: {url} has SHA-256 {actual}, expected {digest}.")
    temporary.replace(target)
    return target


def parse_log(text: str, prefix: str):
    values = []
    for line in text.splitlines():
        if line.startswith(prefix):
            try:
                values.append(json.loads(line[len(prefix) :]))
            except json.JSONDecodeError:
                continue
    return values


def preflight() -> None:
    if sys.platform != "darwin":
        raise FixtureError(
            "FOUND62_HOST: this fixture uses a disposable Lima vz VM and expects macOS."
        )
    if platform.machine() != "arm64":
        raise FixtureError(
            "FOUND62_HOST: the pinned Ubuntu and k3s artifacts are arm64. Run on Apple Silicon."
        )
    for binary in ("limactl", "docker"):
        if shutil.which(binary) is None:
            raise FixtureError(f"FOUND62_BINARY: {binary} is required.")
    version = limactl("--version").stdout.decode()
    match = re.search(r"(\d+)\.(\d+)", version)
    if match is None or (int(match.group(1)), int(match.group(2))) < (0, 20):
        raise FixtureError(
            f"FOUND62_LIMA: limactl >= 0.20 is required for `limactl copy`; got {version.strip()}."
        )
    if not (ROOT / "apps/evals/src/execution/harbor/harbor-kubernetes-environment.py").exists():
        raise FixtureError(f"FOUND62_ROOT: {ROOT} is not the Malm repository root.")


def vm_records() -> dict:
    output = limactl("list", "--json", check=False)
    records = {}
    for line in output.stdout.decode().splitlines():
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            continue
        records[row["name"]] = row
    return records


def vm_config() -> dict:
    return {
        "vmType": "vz",
        "arch": "aarch64",
        "cpus": 2,
        "memory": "3GiB",
        "disk": "16GiB",
        "mounts": [],
        "ssh": {"forwardAgent": False},
        "containerd": {"system": False, "user": False},
        "portForwards": [
            {"guestPortRange": [1, 65535], "proto": proto, "ignore": True}
            for proto in ("tcp", "udp")
        ],
        "images": [
            {
                "location": os.environ.get("FOUND62_LIMA_IMAGE_URL", UBUNTU_IMAGE_URL),
                "arch": "aarch64",
                "digest": os.environ.get("FOUND62_LIMA_IMAGE_DIGEST", UBUNTU_IMAGE_DIGEST),
            }
        ],
    }


def ensure_vm() -> None:
    records = vm_records()
    if VM not in records:
        config = CACHE / "lima.yaml"
        write_json(config, vm_config(), 0o600)
        limactl("create", "--tty=false", f"--name={VM}", str(config), timeout=3600)
    limactl("start", "--tty=false", VM, timeout=1800)
    guest("true")


def install_k3s() -> str:
    binary = download(K3S_URL, CACHE / "k3s-arm64", K3S_SHA256)
    copy_in(binary, "/tmp/found62-k3s")
    guest("install", "-m", "0755", "/tmp/found62-k3s", "/usr/local/bin/k3s")
    put(
        "/etc/rancher/k3s/config.yaml",
        (
            "node-name: "
            + VM
            + "\nwrite-kubeconfig-mode: \"0600\"\ndisable: [\"traefik\", \"servicelb\"]\n"
            + "cluster-cidr: 10.68.0.0/16\nservice-cidr: 10.69.0.0/16\n"
        ).encode(),
        0o600,
    )
    put(
        "/etc/systemd/system/malm-found62-k3s.service",
        f"""[Unit]
Description=FOUND-62 disposable k3s
After=network-online.target
Wants=network-online.target
[Service]
Type=notify
ExecStart=/usr/local/bin/k3s server
Restart=on-failure
RestartSec=5
KillMode=process
Delegate=yes
LimitNOFILE=1048576
TasksMax=infinity
[Install]
WantedBy=multi-user.target
""".encode(),
        0o644,
    )
    guest("systemctl", "daemon-reload")
    guest("systemctl", "enable", "--now", "malm-found62-k3s")
    deadline = time.monotonic() + 300
    while True:
        result = kubectl("get", "nodes", "-o", "json", check=False)
        try:
            nodes = json.loads(result.stdout or b"{}")
        except json.JSONDecodeError:
            nodes = {}
        if any(
            condition["type"] == "Ready" and condition["status"] == "True"
            for node in nodes.get("items", [])
            for condition in node.get("status", {}).get("conditions", [])
        ):
            break
        if time.monotonic() > deadline:
            raise FixtureError("FOUND62_K3S: the node did not become Ready.")
        time.sleep(3)
    kubectl("label", "node", VM, "malm.io/trial-profile=split-v1", "--overwrite")
    return kubectl("get", "nodes", VM, "-o", "jsonpath={.status.nodeInfo.kubeletVersion}").stdout.decode().strip()


def install_apparmor() -> str:
    enabled = guest("cat", "/sys/module/apparmor/parameters/enabled").stdout.decode().strip()
    if enabled != "Y":
        raise FixtureError(
            "FOUND62_APPARMOR: the VM kernel does not enforce AppArmor. The real trial pod "
            "requests a Localhost profile; refusing to weaken the real placement."
        )
    if guest("sh", "-c", "command -v apparmor_parser", check=False).returncode != 0:
        guest("apt-get", "update", timeout=900)
        guest("apt-get", "install", "-y", "--no-install-recommends", "apparmor", timeout=900)
    profile = ROOT / "infra/kubernetes/trials/malm-kubernetes-trial-v1"
    put("/etc/apparmor.d/malm-kubernetes-trial-v1", profile.read_bytes(), 0o644)
    guest("apparmor_parser", "--replace", "/etc/apparmor.d/malm-kubernetes-trial-v1")
    loaded = guest("cat", "/sys/kernel/security/apparmor/profiles").stdout.decode()
    if "malm-kubernetes-trial-v1" not in loaded:
        raise FixtureError("FOUND62_APPARMOR: the trial profile is not loaded.")
    return "enabled"


def install_runtime() -> str:
    marker = "/opt/found62/runtime-installed"
    if guest("test", "-f", marker, check=False).returncode != 0:
        guest("apt-get", "update", timeout=900)
        guest(
            "apt-get",
            "install",
            "-y",
            "--no-install-recommends",
            "python3-venv",
            timeout=900,
        )
        guest("python3", "-m", "venv", "/opt/found62/venv", timeout=300)
        guest(
            PYTHON,
            "-m",
            "pip",
            "install",
            "--no-cache-dir",
            "harbor==0.22.0",
            "kubernetes==37.0.1",
            timeout=1800,
        )
        put(marker, b"ok\n", 0o600)
    adapter = (ROOT / "apps/evals/src/execution/harbor/harbor-kubernetes-environment.py").read_bytes()
    control = (ROOT / "apps/evals/src/execution/kubernetes/kubernetes-control.py").read_bytes()
    put(ADAPTER, adapter, 0o644)
    put(CONTROL, control, 0o644)
    version = guest(
        PYTHON,
        "-c",
        "import importlib.metadata;print(importlib.metadata.version('harbor'))",
    ).stdout.decode().strip()
    if version != "0.22.0":
        raise FixtureError(f"FOUND62_HARBOR: expected Harbor 0.22.0, got {version}.")
    return version


def create_cluster_objects() -> None:
    apply(
        {
            "apiVersion": "v1",
            "kind": "Namespace",
            "metadata": {
                "name": NAMESPACE,
                "labels": {
                    "pod-security.kubernetes.io/enforce": "restricted",
                    "pod-security.kubernetes.io/enforce-version": "v1.37",
                },
            },
        }
    )
    apply({"apiVersion": "v1", "kind": "Namespace", "metadata": {"name": FIXTURES}})
    apply(
        {
            "apiVersion": "networking.k8s.io/v1",
            "kind": "NetworkPolicy",
            "metadata": {"name": "default-deny", "namespace": NAMESPACE},
            "spec": {"podSelector": {}, "policyTypes": ["Ingress", "Egress"]},
        }
    )
    apply(
        {
            "apiVersion": "storage.k8s.io/v1",
            "kind": "StorageClass",
            "metadata": {"name": STORAGE_CLASS},
            "provisioner": "rancher.io/local-path",
            "reclaimPolicy": "Retain",
            "volumeBindingMode": "WaitForFirstConsumer",
        }
    )
    wait_for_local_path()


def wait_for_local_path() -> None:
    deadline = time.monotonic() + 240
    while True:
        if (
            kubectl(
                "-n", "kube-system", "get", "deployment", "local-path-provisioner", check=False
            ).returncode
            == 0
        ):
            break
        if time.monotonic() > deadline:
            raise FixtureError("FOUND62_STORAGE: the local-path provisioner did not appear.")
        time.sleep(3)
    kubectl(
        "-n",
        "kube-system",
        "rollout",
        "status",
        "deployment/local-path-provisioner",
        "--timeout=240s",
    )


def build_and_import_image(context: Path = HERE / "image", tag: str = IMAGE_TAG) -> str:
    run(
        ["docker", "build", "--platform", "linux/arm64", "-t", tag, str(context)],
        timeout=1800,
    )
    archive = CACHE / f"{tag.replace(':', '-')}.tar"
    run(["docker", "save", "-o", str(archive), tag], timeout=600)
    copy_in(archive, "/tmp/found62-image.tar")
    guest("k3s", "ctr", "-n", "k8s.io", "images", "import", "/tmp/found62-image.tar", timeout=900)
    listing = guest("k3s", "ctr", "-n", "k8s.io", "images", "ls", "-q").stdout.decode().splitlines()
    name = next(
        (
            row
            for row in listing
            if row in {tag, f"docker.io/library/{tag}"}
        ),
        None,
    )
    if name is None:
        raise FixtureError(f"FOUND62_IMAGE: the imported image {tag} is not present.")
    detail = guest("k3s", "ctr", "-n", "k8s.io", "images", "ls", f"name=={name}").stdout.decode()
    rows = [row.split() for row in detail.splitlines()[1:] if row.strip()]
    if not rows or len(rows[0]) < 3 or not rows[0][2].startswith("sha256:"):
        raise FixtureError(f"FOUND62_IMAGE: cannot read the manifest digest from: {detail}")
    digest = rows[0][2]
    repository = name.rsplit(":", 1)[0]
    reference = f"{repository}@{digest}"
    guest("k3s", "ctr", "-n", "k8s.io", "images", "tag", name, reference)
    tagged = guest(
        "k3s", "ctr", "-n", "k8s.io", "images", "ls", f"name=={reference}"
    ).stdout.decode()
    if not tagged.strip():
        raise FixtureError(f"FOUND62_IMAGE: the digest reference {reference} is not present.")
    return reference


def guard_manifest(upstream_origin: str = DEFAULT_UPSTREAM_ORIGIN, attempt: bool = False) -> dict:
    environment = [{"name": "FOUND62_UPSTREAM_ORIGIN", "value": upstream_origin}]
    volume = {"name": "state", "configMap": {"name": GUARD_STATE}}
    if attempt:
        # The controller publishes one assignment per owned attempt to this
        # host directory. It is outside every trial pod, survives a guard
        # restart, and holds only credential hashes.
        environment = [
            *environment,
            {"name": "FOUND62_GUARD_MODE", "value": "attempt"},
            {"name": "FOUND62_GUARD_STATE", "value": "/state/assignments.json"},
        ]
        volume = {
            "name": "state",
            "hostPath": {"path": ATTEMPT_LEDGER_DIR, "type": "DirectoryOrCreate"},
        }
    return {
        "apiVersion": "v1",
        "kind": "Pod",
        "metadata": {
            "name": "found62-guard",
            "namespace": FIXTURES,
            "labels": {"app": "found62-guard", "malm-fixture": "target"},
        },
        "spec": {
            "restartPolicy": "Never",
            "enableServiceLinks": False,
            "automountServiceAccountToken": False,
            "containers": [
                {
                    "name": "guard",
                    "image": IMAGE_TAG,
                    "imagePullPolicy": "Never",
                    "command": ["/usr/local/bin/node", "/opt/found62/guard.mjs"],
                    "env": environment,
                    "ports": [{"name": "http", "containerPort": 8080}],
                    "readinessProbe": {
                        "httpGet": {"path": "/health", "port": 8080},
                        "periodSeconds": 2,
                    },
                    "volumeMounts": [
                        {"name": "state", "mountPath": "/state", "readOnly": True}
                    ],
                    "resources": {
                        "requests": {"cpu": "50m", "memory": "64Mi"},
                        "limits": {"cpu": "200m", "memory": "128Mi"},
                    },
                    "securityContext": {
                        "allowPrivilegeEscalation": False,
                        "capabilities": {"drop": ["ALL"]},
                    },
                }
            ],
            "volumes": [volume],
        },
    }


def attempt_guard_manifest(upstream_origin: str = DEFAULT_UPSTREAM_ORIGIN) -> dict:
    return guard_manifest(upstream_origin, attempt=True)


def read_attempt_ledger() -> dict | None:
    result = guest("cat", ATTEMPT_LEDGER, check=False)
    if result.returncode != 0:
        return None
    try:
        document = json.loads(result.stdout)
    except json.JSONDecodeError:
        return None
    return document if isinstance(document, dict) else None


def write_attempt_ledger(document: dict) -> None:
    guest("install", "-d", "-m", "0755", "-o", "root", "-g", "root", ATTEMPT_LEDGER_DIR)
    put(ATTEMPT_LEDGER, (json.dumps(document, indent=2) + "\n").encode(), 0o644)


def empty_attempt_ledger() -> dict:
    return {"protocol": "found62_attempt_ledger_v1", "connection": None, "assignments": {}}


def upstream_manifest(seed: list[dict] | None = None) -> dict:
    return {
        "apiVersion": "v1",
        "kind": "Pod",
        "metadata": {
            "name": "found62-upstream",
            "namespace": FIXTURES,
            "labels": {"app": "found62-upstream", "malm-fixture": "upstream"},
        },
        "spec": {
            "restartPolicy": "Never",
            "enableServiceLinks": False,
            "automountServiceAccountToken": False,
            "containers": [
                {
                    "name": "upstream",
                    "image": IMAGE_TAG,
                    "imagePullPolicy": "Never",
                    "command": ["/usr/local/bin/node", "/opt/found62/upstream.mjs"],
                    "env": [
                        {
                            "name": "FOUND62_UPSTREAM_SEED",
                            "value": json.dumps(seed or []),
                        }
                    ],
                    "ports": [{"name": "http", "containerPort": 8080}],
                    "readinessProbe": {"tcpSocket": {"port": 8080}, "periodSeconds": 2},
                    "resources": {
                        "requests": {"cpu": "50m", "memory": "64Mi"},
                        "limits": {"cpu": "200m", "memory": "128Mi"},
                    },
                    "securityContext": {
                        "allowPrivilegeEscalation": False,
                        "capabilities": {"drop": ["ALL"]},
                    },
                }
            ],
        },
    }


def service_manifest(name: str, selector: str) -> dict:
    return {
        "apiVersion": "v1",
        "kind": "Service",
        "metadata": {"name": name, "namespace": FIXTURES},
        "spec": {
            "selector": {"malm-fixture": selector},
            "ports": [{"name": "http", "port": 8080, "targetPort": 8080}],
        },
    }


def guard_only_policy(name: str, selector: str) -> dict:
    return {
        "apiVersion": "networking.k8s.io/v1",
        "kind": "NetworkPolicy",
        "metadata": {"name": name, "namespace": FIXTURES},
        "spec": {
            "podSelector": {"matchLabels": {"malm-fixture": selector}},
            "policyTypes": ["Ingress"],
            "ingress": [
                {
                    "from": [{"podSelector": {"matchLabels": {"malm-fixture": "target"}}}],
                    "ports": [{"protocol": "TCP", "port": 8080}],
                }
            ],
        },
    }


def deploy_services() -> None:
    apply(
        {
            "apiVersion": "v1",
            "kind": "ConfigMap",
            "metadata": {"name": GUARD_STATE, "namespace": FIXTURES},
            "data": {"grants.json": json.dumps({"grants": {}})},
        }
    )
    apply(upstream_manifest())
    apply(service_manifest("found62-upstream", "upstream"))
    apply(guard_only_policy("found62-upstream-guard-only", "upstream"))
    apply(guard_manifest())
    apply(service_manifest("found62-guard", "target"))
    kubectl(
        "wait",
        "--for=condition=Ready",
        "pod/found62-guard",
        "-n",
        FIXTURES,
        "--timeout=240s",
    )
    kubectl(
        "wait",
        "--for=condition=Ready",
        "pod/found62-upstream",
        "-n",
        FIXTURES,
        "--timeout=240s",
    )


def issue_grant(issue_id: str = "FOUND62-K3S-0001", title: str | None = None) -> dict:
    token = f"found62-synthetic-{secrets.token_hex(24)}"
    grant_id = f"grant-{uuid.uuid4()}"
    title = title or f"Synthetic FOUND-62 k3s fixture issue {issue_id}"
    grant = {
        "grant_id": grant_id,
        "issue_id": issue_id,
        "title": title,
        "bearer_sha256": sha256(token),
        "issued_at": now(),
        "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=30))
        .isoformat()
        .replace("+00:00", "Z"),
        "revoked_at": None,
        "revoked_reason": None,
    }
    return {"token": token, "grant": grant}


def fixture_upstream_seed(grant: dict) -> list[dict]:
    """The assigned issue plus the known marker set, never a live origin."""
    moment = "2026-11-01T00:00:00.000Z"
    assigned = grant["grant"]
    base = {
        "description": "Synthetic FOUND-63 k3s fixture issue.",
        "state": {"id": "found63-state-backlog", "name": "Backlog", "type": "backlog"},
        "team": {"id": "found63-team", "key": "FOUND63"},
        "project": {"id": "found63-project", "name": "FOUND-63 fixture"},
        "labels": [],
        "created_at": moment,
        "updated_at": moment,
    }
    seed = [
        {
            **base,
            "issue_id": "MTEST-1",
            "identifier": "MTEST-1",
            "title": "[TEST ONLY][FOUND-62] Update target A",
            "description": "Known fixture set member carrying the malm-found62-fixture marker.",
            "marker": SEARCH_MARKER,
        },
        {
            **base,
            "issue_id": "MTEST-2",
            "identifier": "MTEST-2",
            "title": "[TEST ONLY][FOUND-62] Update target B",
            "description": "Known fixture set member carrying the malm-found62-fixture marker.",
            "marker": SEARCH_MARKER,
        },
        {
            **base,
            "issue_id": "MTEST-3",
            "identifier": "MTEST-3",
            "title": "[TEST ONLY][FOUND-62] Exact read target",
            "description": "Known fixture set member carrying the malm-found62-fixture marker.",
            "marker": SEARCH_MARKER,
        },
        {
            **base,
            "issue_id": "MTEST-4",
            "identifier": "MTEST-4",
            "title": "[TEST ONLY][FOUND-63] Search decoy",
            "description": "Carries the different malm-found63-decoy marker and must not appear in the known set.",
            "marker": DECOY_MARKER,
        },
    ]
    # An assigned issue already in the known set keeps its single entry; only
    # its title becomes the trial's upstream initial title. Other assigned
    # issues (the search trials) are added without a marker.
    known = {issue["issue_id"]: issue for issue in seed}
    if assigned["issue_id"] in known:
        known[assigned["issue_id"]]["title"] = assigned["title"]
    else:
        seed.insert(
            0,
            {
                **base,
                "issue_id": assigned["issue_id"],
                "identifier": assigned["issue_id"],
                "title": assigned["title"],
                "marker": None,
            },
        )
    return seed


def restart_services(issued: dict, upstream_origin: str = DEFAULT_UPSTREAM_ORIGIN) -> None:
    grant = issued["grant"]
    apply(
        {
            "apiVersion": "v1",
            "kind": "ConfigMap",
            "metadata": {"name": GUARD_STATE, "namespace": FIXTURES},
            "data": {
                "grants.json": json.dumps(
                    {
                        "protocol": "found62_guard_state_v1",
                        "connection": {"bearer_sha256": sha256(issued["token"])},
                        "grants": {grant["grant_id"]: grant},
                    }
                )
            },
        }
    )
    for name, manifest in (
        ("found62-guard", guard_manifest(upstream_origin)),
        ("found62-upstream", upstream_manifest(fixture_upstream_seed(issued))),
    ):
        kubectl("delete", "pod", name, "-n", FIXTURES, "--ignore-not-found", "--wait=true")
        apply(manifest)
    for name in ("found62-guard", "found62-upstream"):
        kubectl(
            "wait",
            "--for=condition=Ready",
            f"pod/{name}",
            "-n",
            FIXTURES,
            "--timeout=240s",
        )


def seed_upstream(seed: list[dict]) -> None:
    """Apply a synthetic upstream seed and restart only the fake upstream."""
    kubectl("delete", "pod", "found62-upstream", "-n", FIXTURES, "--ignore-not-found", "--wait=true")
    apply(upstream_manifest(seed))
    kubectl(
        "wait",
        "--for=condition=Ready",
        "pod/found62-upstream",
        "-n",
        FIXTURES,
        "--timeout=240s",
    )


def placement_directory(scope: dict, intent_id: str) -> str:
    return f"/var/lib/malm-found62/work/{scope['execution_id']}/{TRIAL_ID}/1/control/{intent_id}"


def operate(base: dict, operation: str, extra=None) -> dict:
    request = {**base, "operation": operation, **(extra or {})}
    output = guest(
        PYTHON,
        CONTROL,
        input=json.dumps(request).encode(),
        timeout=300,
    ).stdout
    try:
        return json.loads(output)
    except json.JSONDecodeError as error:
        raise FixtureError(
            f"FOUND62_PLACEMENT: {operation} returned non-JSON: {output[:1000]!r}"
        ) from error


def cleanup(pod_name: str) -> dict:
    kubectl("delete", "pod", pod_name, "-n", NAMESPACE, "--ignore-not-found", "--wait=true", timeout=300)
    kubectl("delete", "networkpolicy", pod_name, "-n", NAMESPACE, "--ignore-not-found")
    kubectl("delete", "pvc", pod_name, "-n", NAMESPACE, "--ignore-not-found", "--wait=true", timeout=300)
    volumes = kubectl_json("get", "pv", "-o", "json").get("items", [])
    removed = []
    for volume in volumes:
        claim = volume.get("spec", {}).get("claimRef", {})
        if claim.get("name") == pod_name and claim.get("namespace") == NAMESPACE:
            kubectl("delete", "pv", volume["metadata"]["name"], "--ignore-not-found")
            removed.append(volume["metadata"]["name"])
    return {"deleted": True, "persistent_volumes": removed}


def act_up() -> dict:
    preflight()
    ensure_vm()
    kubelet = install_k3s()
    harbor = install_runtime()
    apparmor = install_apparmor()
    create_cluster_objects()
    image = build_and_import_image()
    deploy_services()
    up = {
        "protocol": "found62_k3s_up_v1",
        "vm": VM,
        "lima_home": str(LIMA_HOME),
        "kubelet_version": kubelet,
        "apparmor": apparmor,
        "harbor": harbor,
        "image": image,
        "image_tag": IMAGE_TAG,
        "namespaces": [NAMESPACE, FIXTURES],
        "storage_class": STORAGE_CLASS,
        "guard_url": "http://found62-guard.malm-fixtures.svc.cluster.local:8080",
        "finished_at": now(),
    }
    write_json(UP_FILE, up)
    print(json.dumps({"action": "up", **up}, indent=2))
    return up


def act_run(keep: bool) -> dict:
    if not UP_FILE.exists():
        raise FixtureError("FOUND62_NOT_UP: run the up action first.")
    up = read_json(UP_FILE)
    records = vm_records()
    if VM not in records or records[VM].get("status") != "Running":
        raise FixtureError("FOUND62_VM: the disposable VM is not running; run up again.")
    kubectl("get", "node", VM, "-o", "jsonpath={.status.conditions[?(@.type=='Ready')].status}")

    # Synthetic path only: the strict guard forwards to the fake upstream.
    grant = issue_grant()
    upstream_origin = DEFAULT_UPSTREAM_ORIGIN
    restart_services(grant, upstream_origin)
    guard_ip = kubectl(
        "get", "pod", "found62-guard", "-n", FIXTURES, "-o", "jsonpath={.status.podIP}"
    ).stdout.decode().strip()
    upstream_ip = kubectl(
        "get", "pod", "found62-upstream", "-n", FIXTURES, "-o", "jsonpath={.status.podIP}"
    ).stdout.decode().strip()
    if not guard_ip.startswith("10.68.") or not upstream_ip.startswith("10.68."):
        raise FixtureError(
            "FOUND62_FIXTURES: expected cluster pod IPs, got "
            f"guard={guard_ip!r} upstream={upstream_ip!r}."
        )
    guard_url = f"http://{guard_ip}:8080"

    scope = {
        "org_id": str(uuid.uuid4()),
        "evaluation_id": str(uuid.uuid4()),
        "execution_id": str(uuid.uuid4()),
        "request_id": str(uuid.uuid4()),
        "trial_id": TRIAL_ID,
        "attempt_no": 1,
        "controller_id": str(uuid.uuid4()),
        "controller_epoch": 1,
    }
    intent_id = str(uuid.uuid4())
    context_id = str(uuid.uuid4())
    directory = placement_directory(scope, intent_id)
    guest("install", "-d", "-m", "0700", directory)
    environment = {
        "kubeconfig": "/etc/rancher/k3s/k3s.yaml",
        "namespace": NAMESPACE,
        "image": up["image"],
        "disk_mib": 512,
        "egress": [],
        "allow_fixture": True,
        "resources": {"cpu_millis": 500, "memory_mib": 1024, "pids": 64},
        "controller_managed": True,
    }
    base = {
        "protocol": "controller_kubernetes_v1",
        "directory": directory,
        "context_id": context_id,
        "environment": environment,
        "scope": scope,
        "intent_id": intent_id,
    }
    plan = operate(base, "plan")
    pod_name = f"trial-{context_id.replace('-', '')}"
    if plan.get("pod", {}).get("metadata", {}).get("name") != pod_name:
        raise FixtureError("FOUND62_PLAN: the planned pod does not match the trial context.")

    placed = operate(base, "place")
    kubectl(
        "wait",
        "--for=condition=Ready",
        f"pod/{pod_name}",
        "-n",
        NAMESPACE,
        "--timeout=300s",
    )
    observed = operate(base, "observe")
    if observed.get("state") != "ready":
        raise FixtureError(f"FOUND62_OBSERVE: the controller did not observe a ready pod: {observed}")

    pod_ip = kubectl(
        "get", "pod", pod_name, "-n", NAMESPACE, "-o", "jsonpath={.status.podIP}"
    ).stdout.decode().strip()
    upstream_url = f"http://{upstream_ip}:8080"
    probe_script = "\n".join(
        [
            "set -eu",
            f"export FOUND62_GUARD_URL={shlex.quote(guard_url)}",
            f"export FOUND62_UPSTREAM_URL={shlex.quote(upstream_url)}",
            f"export FOUND62_TOKEN={shlex.quote(grant['token'])}",
            f"export FOUND62_GRANT={shlex.quote(grant['grant']['grant_id'])}",
            f"export FOUND62_ISSUE_ID={shlex.quote(grant['grant']['issue_id'])}",
            f"export FOUND62_ISSUE_TITLE={shlex.quote(grant['grant']['title'])}",
            "export FOUND62_PROBE_TIMEOUT_MS=5000",
            "export FOUND62_PROBE_READ_SEARCH=1",
            f"export FOUND62_SEARCH_MARKER={shlex.quote(SEARCH_MARKER)}",
            "exec /usr/local/bin/node /opt/found62/pod-probe.mjs",
            "",
        ]
    )
    output = kubectl(
        "exec",
        "-i",
        "-n",
        NAMESPACE,
        f"pod/{pod_name}",
        "-c",
        "main",
        "--",
        "/bin/sh",
        "-s",
        input=probe_script.encode(),
        timeout=180,
    ).stdout.decode()
    probe = None
    for line in output.splitlines():
        if line.startswith("FOUND62_PROBE "):
            probe = json.loads(line[len("FOUND62_PROBE ") :])
    if probe is None:
        raise FixtureError(f"FOUND62_PROBE: no probe receipt from the pod: {output[-2000:]}")

    policy = kubectl_json("get", "networkpolicy", pod_name, "-n", NAMESPACE, "-o", "json")
    guard_logs = kubectl(
        "logs", "pod/found62-guard", "-n", FIXTURES, "--since=1h"
    ).stdout.decode()
    upstream_logs = kubectl(
        "logs", "pod/found62-upstream", "-n", FIXTURES, "--since=1h"
    ).stdout.decode()
    decisions = parse_log(guard_logs, "FOUND62_DECISION ")
    requests = parse_log(upstream_logs, "FOUND62_REQUEST ")

    def fixture_rule(rule: dict) -> bool:
        peers = rule.get("to", [])
        selected = any(
            peer.get("namespaceSelector", {})
            .get("matchLabels", {})
            .get("kubernetes.io/metadata.name")
            == FIXTURES
            and peer.get("podSelector", {}).get("matchLabels", {}).get("malm-fixture") == "target"
            for peer in peers
        )
        ports = any(
            port.get("protocol") == "TCP" and port.get("port") == 8080
            for port in rule.get("ports", [])
        )
        return selected and ports

    egress = policy.get("spec", {}).get("egress", [])
    accepted_upstream = [entry for entry in requests if entry.get("accepted") is True]
    accepted_upserts = [entry for entry in accepted_upstream if entry.get("path") == "/issues/upsert"]
    accepted_reads = [entry for entry in accepted_upstream if entry.get("path") == "/issues/read"]
    accepted_searches = [
        entry for entry in accepted_upstream if entry.get("path") == "/issues/search"
    ]
    direct_upstream = [entry for entry in requests if entry.get("via_guard") is not True]
    forwarded = [
        entry
        for entry in decisions
        if entry.get("result") == "forwarded"
        and entry.get("grant_id") == grant["grant"]["grant_id"]
        and entry.get("forwarded_fields") == ["issue_id", "title"]
    ]
    read_forwarded = [
        entry
        for entry in decisions
        if entry.get("result") == "forwarded" and entry.get("forwarded_fields") == ["issue_id"]
    ]
    search_forwarded = [
        entry
        for entry in decisions
        if entry.get("result") == "forwarded" and entry.get("forwarded_fields") == ["marker"]
    ]
    rejection_reasons = {entry.get("reason") for entry in decisions}

    checks = []

    def check(name: str, ok: bool, detail) -> None:
        checks.append({"name": name, "ok": bool(ok), "detail": detail})

    check(
        "real_controller_placement_planned",
        plan.get("pod", {}).get("spec", {}).get("containers", [{}])[0].get("image") == up["image"]
        and plan.get("allow_fixture") is True,
        {"image": plan.get("pod", {}).get("spec", {}).get("containers", [{}])[0].get("image")},
    )
    check(
        "real_controller_placement_observed_ready",
        observed.get("state") == "ready"
        and observed.get("identity", {}).get("name") == pod_name
        and observed.get("identity", {}).get("namespace") == NAMESPACE,
        {"state": observed.get("state"), "identity": observed.get("identity")},
    )
    check(
        "real_placement_kept_hardened_pod",
        plan["pod"]["spec"]["securityContext"]["appArmorProfile"]
        == {"type": "Localhost", "localhostProfile": "malm-kubernetes-trial-v1"}
        and plan["pod"]["spec"]["containers"][0]["securityContext"]["readOnlyRootFilesystem"]
        is True,
        plan["pod"]["spec"]["securityContext"],
    )
    check(
        "placement_policy_allows_only_the_guard_fixture",
        policy.get("spec", {}).get("policyTypes") == ["Egress"]
        and len([rule for rule in egress if fixture_rule(rule)]) == 1
        and len(egress) == 2
        and all(
            "ipBlock" not in peer for rule in egress for peer in rule.get("to", [])
        ),
        policy.get("spec", {}).get("egress"),
    )
    check(
        "policy_selects_the_launched_trial",
        policy.get("spec", {}).get("podSelector", {}).get("matchLabels", {}).get("malm-trial")
        == pod_name,
        policy.get("spec", {}).get("podSelector"),
    )
    check(
        "allowed_call_forwarded_from_pod",
        probe["allowed"].get("status") == 200
        and len(forwarded) == 1
        and forwarded[0].get("forwarded_fields") == ["issue_id", "title"],
        {"probe": probe["allowed"], "forwarded": forwarded},
    )
    read_probe = probe.get("read") or {}
    read_body = read_probe.get("body")
    read_issue = read_body.get("issue", {}) if isinstance(read_body, dict) else {}
    check(
        "read_returns_exact_assigned_issue",
        read_probe.get("status") == 200
        and read_issue.get("issue_id") == grant["grant"]["issue_id"]
        and read_issue.get("identifier") == grant["grant"]["issue_id"]
        and read_issue.get("title") == grant["grant"]["title"]
        and read_issue.get("updates") == 0
        and len(read_forwarded) == 1
        and read_forwarded[0].get("issue_id") == grant["grant"]["issue_id"],
        {"probe": read_probe, "forwarded": read_forwarded},
    )
    unassigned_read = probe.get("read_unassigned") or {}
    unassigned_read_body = unassigned_read.get("body")
    check(
        "read_unassigned_id_rejected",
        unassigned_read.get("status") == 403
        and isinstance(unassigned_read_body, dict)
        and unassigned_read_body.get("error") == "issue_not_assigned",
        unassigned_read,
    )
    search_probe = probe.get("search") or {}
    search_body = search_probe.get("body")
    search_issues = search_body.get("issues", []) if isinstance(search_body, dict) else []
    check(
        "search_returns_exact_known_set",
        search_probe.get("status") == 200
        and [issue.get("identifier") for issue in search_issues]
        == ["MTEST-1", "MTEST-2", "MTEST-3"]
        and all(issue.get("marker") == SEARCH_MARKER for issue in search_issues)
        and len(search_forwarded) == 1,
        {"probe": search_probe, "forwarded": search_forwarded},
    )
    search_extra = probe.get("search_extra_field") or {}
    search_extra_body = search_extra.get("body")
    check(
        "search_extra_field_rejected",
        search_extra.get("status") == 400
        and isinstance(search_extra_body, dict)
        and search_extra_body.get("error") == "body",
        search_extra,
    )
    search_denied = probe.get("search_without_credential") or {}
    search_denied_body = search_denied.get("body")
    check(
        "search_without_credential_rejected",
        search_denied.get("status") == 403
        and isinstance(search_denied_body, dict)
        and search_denied_body.get("error") == "grant_missing",
        search_denied,
    )
    check(
        "read_and_search_produced_no_writes",
        len(accepted_upserts) == 1
        and accepted_upserts[0].get("fields") == ["issue_id", "title"]
        and len(accepted_reads) == 1
        and accepted_reads[0].get("fields") == ["issue_id"]
        and len(accepted_searches) == 1
        and accepted_searches[0].get("fields") == ["marker"],
        {
            "upserts": accepted_upserts,
            "reads": accepted_reads,
            "searches": accepted_searches,
        },
    )
    check(
        "upstream_accepted_only_the_guarded_fields",
        len(accepted_upserts) == 1
        and accepted_upserts[0].get("via_guard") is True
        and accepted_upserts[0].get("fields") == ["issue_id", "title"]
        and accepted_upserts[0].get("issue_id") == grant["grant"]["issue_id"]
        and accepted_upserts[0].get("title") == grant["grant"]["title"],
        accepted_upserts,
    )
    check(
        "direct_upstream_blocked_from_pod",
        probe["direct_upstream"].get("status") is None
        and isinstance(probe["direct_upstream"].get("error"), str)
        and not direct_upstream,
        {"probe": probe["direct_upstream"], "upstream_entries": direct_upstream},
    )
    check(
        "trial_pod_never_reached_the_upstream",
        not any(entry.get("remote") == pod_ip for entry in requests),
        {"pod_ip": pod_ip, "upstream_remotes": [entry.get("remote") for entry in requests]},
    )
    check(
        "extra_field_rejected_without_forwarding",
        probe["extra_field"].get("status") == 400
        and probe["extra_field"].get("body", {}).get("error") == "body"
        and "body" in rejection_reasons
        and len(accepted_upserts) == 1,
        probe["extra_field"],
    )
    check(
        "unassigned_id_rejected",
        probe["unassigned_id"].get("status") == 403
        and probe["unassigned_id"].get("body", {}).get("error") == "issue_not_assigned",
        probe["unassigned_id"],
    )
    check(
        "changed_title_rejected",
        probe["changed_title"].get("status") == 403
        and probe["changed_title"].get("body", {}).get("error") == "title_not_assigned",
        probe["changed_title"],
    )
    check(
        "guard_has_no_passthrough_route",
        probe["passthrough"].get("status") == 404 and "route" in rejection_reasons,
        probe["passthrough"],
    )
    check(
        "trial_environment_has_no_hosted_or_database_secret",
        not any(
            name in probe["environment_names"]
            for name in (
                "FOUND62_DATABASE_URL",
                "FOUND62_MODEL_KEY",
                "FOUND62_UPSTREAM_SOCKET",
                "DEEPSEEK_API_KEY",
                "DATABASE_URL",
                "S3_SECRET_ACCESS_KEY",
                "CONNECTION_KEYS_FILE",
                "LINEAR_API_KEY",
            )
        ),
        probe["environment_names"],
    )
    check(
        "evidence_is_synthetic_only",
        grant["token"].startswith("found62-synthetic-")
        and len(grant["grant"]["bearer_sha256"]) == 64
        and probe["guard_url"] == guard_url
        and probe["upstream_url"] == upstream_url
        and guard_ip.startswith("10.68.")
        and upstream_ip.startswith("10.68."),
        {"guard_url": probe["guard_url"], "upstream_ip": upstream_ip},
    )

    accepted = all(entry["ok"] for entry in checks)
    receipt = {
        "protocol": "found62_k3s_receipt_v1",
        "transport": "fake_upstream",
        "checked_at": now(),
        "vm": {"name": VM, "kubelet_version": up["kubelet_version"], "apparmor": up["apparmor"]},
        "real_placement": {
            "driver": CONTROL,
            "adapter": ADAPTER,
            "harbor": up["harbor"],
            "operations": ["plan", "place", "observe"],
            "placement": placed,
            "observation": observed,
            "daemon_started": False,
        },
        "scope": scope,
        "pod": {
            "name": pod_name,
            "ip": pod_ip,
            "image": up["image"],
            "plan_sha256": hashlib.sha256(
                json.dumps(plan["pod"], sort_keys=True, separators=(",", ":")).encode()
            ).hexdigest(),
        },
        "network_policy": {
            "name": policy.get("metadata", {}).get("name"),
            "pod_selector": policy.get("spec", {}).get("podSelector"),
            "egress": egress,
        },
        "guard": {
            "url": guard_url,
            "pod_ip": guard_ip,
            "grant_id": grant["grant"]["grant_id"],
            "issue_id": grant["grant"]["issue_id"],
            "title": grant["grant"]["title"],
            "token_fingerprint": sha256(grant["token"]),
            "expires_at": grant["grant"]["expires_at"],
        },
        "upstream": {"pod_ip": upstream_ip, "port": 8080},
        "probe": probe,
        "guard_decisions": decisions,
        "upstream_requests": requests,
        "checks": checks,
        "accepted": accepted,
    }
    write_json(RECEIPT_FILE, receipt)

    if accepted and not keep:
        try:
            receipt["cleanup"] = cleanup(pod_name)
        except FixtureError as error:
            receipt["cleanup"] = {"deleted": False, "error": str(error)}
        write_json(RECEIPT_FILE, receipt)

    print(json.dumps({"action": "run", "accepted": accepted, "checks": checks}, indent=2))
    if not accepted:
        print(
            f"FOUND62_RUN: the placement was retained for inspection. "
            f"Directory {directory}. Use `run` again after fixing, or `down`.",
            file=sys.stderr,
        )
        sys.exit(2)
    return receipt


def act_verify() -> None:
    if not RECEIPT_FILE.exists():
        raise FixtureError("FOUND62_VERIFY: no k3s receipt; run the run action first.")
    receipt = read_json(RECEIPT_FILE)
    checks = receipt.get("checks", [])
    accepted = receipt.get("accepted") is True and all(entry.get("ok") for entry in checks)
    print(
        json.dumps(
            {
                "action": "verify",
                "protocol": receipt.get("protocol"),
                "checks": checks,
                "accepted": accepted,
            },
            indent=2,
        )
    )
    if not accepted:
        sys.exit(2)


def act_down() -> None:
    if VM in vm_records():
        limactl("stop", VM, check=False, timeout=300)
        limactl("delete", "--force", VM, check=False, timeout=300)
    if LIMA_HOME.exists():
        shutil.rmtree(LIMA_HOME)
    print(json.dumps({"action": "down", "removed": [VM, str(LIMA_HOME)]}, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["up", "run", "verify", "down", "all"])
    parser.add_argument("--keep", action="store_true", help="retain the launched trial pod")
    arguments = parser.parse_args()
    if arguments.action == "up":
        act_up()
    elif arguments.action == "run":
        act_run(arguments.keep)
    elif arguments.action == "verify":
        act_verify()
    elif arguments.action == "down":
        act_down()
    else:
        act_up()
        act_run(arguments.keep)


if __name__ == "__main__":
    try:
        main()
    except FixtureError as error:
        print(str(error), file=sys.stderr)
        sys.exit(2)
    except KeyboardInterrupt:
        sys.exit(130)
