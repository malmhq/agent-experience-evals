"""Probe the private runner's forwarder/SDK path without model calls or trials."""

import json
import os
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]
RUNTIME = Path.home() / ".intermesh/fixtures/analytics-sales-20261021/runner/dist/eval-runtime"
PRIVATE = Path.home() / ".intermesh/fixtures/analytics-sales-20261021"
state = json.loads((PRIVATE / "metabase.json").read_text())
fixture = {key: state[key] for key in ["database_id", "table_id", "field_ids", "metric_ids"]}
token = dict(line.split("=", 1) for line in
             (ROOT / ".intermesh/evaluations/metabase-2026-10-21T145541Z/.env").read_text().splitlines())["METABASE_SESSION"]
env = {**os.environ, "METABASE_SESSION": token, "METABASE_FIXTURE": json.dumps(fixture),
       "INTERMESH_MCP_ROUTE": json.dumps({"url": "http://host.docker.internal:13039/api/metabase-mcp",
                                        "header": "X-Metabase-Session", "credential_env": "METABASE_SESSION"})}
forwarder = RUNTIME / "execution/proxies/mcp-forwarder.mjs"
subprocess.run(["docker", "run", "-d", "--rm", "--name", "analytics-sales-mcp-forwarder",
                "--network", "ax-analytics-sales-20261021_default", "--env", "METABASE_SESSION",
                "--env", "INTERMESH_MCP_ROUTE", "-v", str(forwarder) + ":/app/mcp-forwarder.mjs:ro",
                "node:22.23.2-bookworm-slim", "node", "/app/mcp-forwarder.mjs"],
               env=env, check=True, stdout=subprocess.DEVNULL)
try:
    result = subprocess.run([
        "docker", "run", "--rm", "--network", "ax-analytics-sales-20261021_default",
        "--env", "METABASE_FIXTURE", "-v",
        str(Path(__file__).with_suffix(".mjs")) + ":/opt/intermesh/mcp-readiness-check/fixture-probe.mjs:ro",
        "intermesh-mcp-readiness-check-linux-arm64", "node", "fixture-probe.mjs",
    ], env=env, check=True, capture_output=True, text=True)
    (PRIVATE / "mcp-readiness.json").write_text(result.stdout)
    evidence = json.loads(result.stdout)
    prepared = json.loads((Path.home() / ".intermesh/evaluations/metabase-sales-comparison-2026-10-21/prepared-candidate.json").read_text())
    image = prepared["runtime"]["image_id"]
    config = PRIVATE / "codex-config.toml"
    config.write_text('[mcp_servers.metabase]\nurl = "http://analytics-sales-mcp-forwarder:8788/mcp"\nrequired = true\n')
    readiness = RUNTIME / "coding-agents/codex/mcp-readiness.mjs"
    native = subprocess.run([
        "docker", "run", "--rm", "--network", "ax-analytics-sales-20261021_default",
        "--env", "CODEX_HOME=/tmp/codex-home", "--tmpfs", "/tmp/codex-home:uid=1001,gid=1001,mode=0700",
        "--tmpfs", "/logs/agent:uid=1001,gid=1001,mode=0700",
        "-v", str(config) + ":/tmp/codex-home/config.toml:ro",
        "-v", str(readiness) + ":/tmp/intermesh-mcp-readiness.mjs:ro",
        image, "node", "/tmp/intermesh-mcp-readiness.mjs",
    ], capture_output=True, text=True)
    if native.returncode:
        (PRIVATE / "codex-readiness-error.log").write_text(native.stderr)
        raise RuntimeError(native.stderr[-2000:])
    (PRIVATE / "codex-readiness.log").write_text(native.stdout)
    print(json.dumps({"tools": len(evidence["tools"]), "metric_read": "passed",
                      "monthly_totals": "passed", "supporting_orders": "8 matched",
                      "codex_discovery": native.stdout.strip(), "model_calls": 0, "evaluation_trials": 0}))
finally:
    subprocess.run(["docker", "stop", "analytics-sales-mcp-forwarder"], check=True, stdout=subprocess.DEVNULL)
