import base64
import ipaddress
import json
from pathlib import Path
import subprocess

def kubectl(*args, data=None):
    return subprocess.run(["/usr/local/bin/k3s", "kubectl", *args], input=data, stdout=subprocess.PIPE, check=True).stdout

def apply(body):
    kubectl("apply", "--server-side", "-f", "-", data=json.dumps(body).encode())

nodes=json.loads(kubectl("get", "nodes", "-o", "json"))["items"]
assert len(nodes)==1 and nodes[0]["metadata"]["name"]=="malm-found62-k3s"
NODES=(nodes[0]["metadata"]["name"],)
address=str(ipaddress.IPv4Address(next(a["address"] for a in nodes[0]["status"]["addresses"] if a["type"]=="InternalIP")))
REGISTRY_IMAGE = "docker.io/library/registry@sha256:325b4b29b041e82803abeb703e201655e4e23ab83264ec1a7c9ddb0a5b14a6e0"

def write(path, body, mode=0o600):
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() and target.read_text() != body:
        raise RuntimeError(
            f"Refusing to change an existing rehearsal configuration: {path}"
        )
    target.write_text(body)
    target.chmod(mode)

def certificates(address):
    """Keep the signing key on the control node; issue a separate registry client."""
    root = Path("/var/lib/malm-k3s/pki")
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    if not (root / "client.crt").exists():
        commands = [
            [
                "openssl",
                "req",
                "-x509",
                "-newkey",
                "rsa:2048",
                "-nodes",
                "-days",
                "30",
                "-subj",
                "/CN=Malm rehearsal CA",
                "-keyout",
                "ca.key",
                "-out",
                "ca.crt",
            ],
        ]
        for role, extension in [
            ("server", f"subjectAltName=IP:{address}\nextendedKeyUsage=serverAuth\n"),
            ("client", "extendedKeyUsage=clientAuth\n"),
        ]:
            write(root / f"{role}.ext", extension)
            commands += [
                [
                    "openssl",
                    "req",
                    "-new",
                    "-newkey",
                    "rsa:2048",
                    "-nodes",
                    "-subj",
                    f"/CN=Malm rehearsal {role}",
                    "-keyout",
                    f"{role}.key",
                    "-out",
                    f"{role}.csr",
                ],
                [
                    "openssl",
                    "x509",
                    "-req",
                    "-days",
                    "30",
                    "-in",
                    f"{role}.csr",
                    "-CA",
                    "ca.crt",
                    "-CAkey",
                    "ca.key",
                    "-CAcreateserial",
                    "-extfile",
                    f"{role}.ext",
                    "-out",
                    f"{role}.crt",
                ],
            ]
        for command in commands:
            subprocess.run(command, cwd=root, check=True, capture_output=True)
        for path in root.iterdir():
            path.chmod(0o600)
    return {
        name: (root / name).read_text()
        for name in ["ca.crt", "client.crt", "client.key", "server.crt", "server.key"]
    }

def registry(tls):
    """Run only the trusted registry on the control node, requiring client TLS."""
    namespace = "malm-infra"
    apply({"apiVersion": "v1", "kind": "Namespace", "metadata": {"name": namespace}})
    apply(
        {
            "apiVersion": "v1",
            "kind": "Secret",
            "metadata": {"name": "registry-tls", "namespace": namespace},
            "data": {
                name: base64.b64encode(tls[name].encode()).decode()
                for name in ["ca.crt", "server.crt", "server.key"]
            },
        }
    )
    config = {
        "version": 0.1,
        "storage": {"filesystem": {"rootdirectory": "/var/lib/registry"}},
        "http": {
            "addr": ":5000",
            "tls": {
                "certificate": "/tls/server.crt",
                "key": "/tls/server.key",
                "clientcas": ["/tls/ca.crt"],
            },
        },
    }
    apply(
        {
            "apiVersion": "v1",
            "kind": "ConfigMap",
            "metadata": {"name": "registry-config", "namespace": namespace},
            "data": {"config.yml": json.dumps(config)},
        }
    )
    apply(
        {
            "apiVersion": "apps/v1",
            "kind": "Deployment",
            "metadata": {"name": "registry", "namespace": namespace},
            "spec": {
                "replicas": 1,
                "selector": {"matchLabels": {"app": "malm-rehearsal-registry"}},
                "template": {
                    "metadata": {"labels": {"app": "malm-rehearsal-registry"}},
                    "spec": {
                        "nodeSelector": {"kubernetes.io/hostname": NODES[0]},
                        "tolerations": [
                            {
                                "key": "malm-control",
                                "operator": "Equal",
                                "value": "true",
                                "effect": "NoSchedule",
                            }
                        ],
                        "automountServiceAccountToken": False,
                        "containers": [
                            {
                                "name": "registry",
                                "image": REGISTRY_IMAGE,
                                "args": ["serve", "/config/config.yml"],
                                "ports": [{"containerPort": 5000, "hostPort": 5000}],
                                "resources": {
                                    "requests": {"cpu": "100m", "memory": "128Mi"},
                                    "limits": {"cpu": "500m", "memory": "256Mi"},
                                },
                                "readinessProbe": {"tcpSocket": {"port": 5000}},
                                "volumeMounts": [
                                    {"name": "data", "mountPath": "/var/lib/registry"},
                                    {
                                        "name": "tls",
                                        "mountPath": "/tls",
                                        "readOnly": True,
                                    },
                                    {
                                        "name": "config",
                                        "mountPath": "/config",
                                        "readOnly": True,
                                    },
                                ],
                            }
                        ],
                        "volumes": [
                            {
                                "name": "data",
                                "hostPath": {
                                    "path": "/var/lib/malm-k3s/registry",
                                    "type": "DirectoryOrCreate",
                                },
                            },
                            {
                                "name": "tls",
                                "secret": {
                                    "secretName": "registry-tls",
                                    "defaultMode": 0o400,
                                },
                            },
                            {
                                "name": "config",
                                "configMap": {"name": "registry-config"},
                            },
                        ],
                    },
                },
            },
        }
    )
    kubectl(
        "-n", namespace, "rollout", "status", "deployment/registry", "--timeout=180s"
    )

tls=certificates(address)
registry(tls)
registry_settings={"configs":{address+":5000":{"tls":{"ca_file":"/var/lib/malm-k3s/pki/ca.crt","cert_file":"/var/lib/malm-k3s/pki/client.crt","key_file":"/var/lib/malm-k3s/pki/client.key"}}}}
write("/etc/rancher/k3s/registries.yaml",json.dumps(registry_settings))
print(address+":5000")
