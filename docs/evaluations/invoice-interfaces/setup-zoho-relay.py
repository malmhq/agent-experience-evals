#!/usr/bin/env python3
"""Start a loopback-only relay using an existing private Zoho endpoint file."""
import json
import os
import secrets
import subprocess
import sys
from pathlib import Path

private = Path(sys.argv[1]).expanduser().resolve()
path = private / "zoho-upstream.json"
config = json.loads(path.read_text())
if "relay_token" not in config:
    config["relay_token"] = secrets.token_hex(32)
    path.chmod(0o600)
    path.write_text(json.dumps(config) + "\n")
path.chmod(0o600)
image = json.loads(subprocess.check_output(
    ["docker", "image", "inspect", "invoice-eval-dss:f822b554c526"], text=True))[0]["Id"]
compose = {
    "name": "invoice-zoho-relay",
    "services": {"relay": {
        "image": image,
        "user": f"{os.getuid()}:{os.getgid()}",
        "command": ["python", "/relay.py"],
        "read_only": True,
        "cap_drop": ["ALL"],
        "security_opt": ["no-new-privileges:true"],
        "volumes": [str(Path(__file__).with_name("zoho-relay.py").resolve()) + ":/relay.py:ro",
                    str(path) + ":/private/upstream.json:ro"],
        "ports": ["127.0.0.1:18540:8540"],
    }},
}
compose_path = private / "zoho-relay.compose.json"
compose_path.write_text(json.dumps(compose, indent=2) + "\n")
subprocess.run(["docker", "compose", "-f", str(compose_path), "up", "-d"], check=True)
print("Private relay started on localhost:18540/mcp; endpoint and bearer token remain outside Git.")
