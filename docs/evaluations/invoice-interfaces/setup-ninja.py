#!/usr/bin/env python3
"""Prepare the isolated local stack; keep generated credentials outside Git."""
import base64
import json
import secrets
import shutil
import subprocess
import sys
from pathlib import Path

source = Path(__file__).parent
private = Path(sys.argv[1]).expanduser().resolve()
private.mkdir(mode=0o700, parents=True, exist_ok=True)
private.chmod(0o700)
env_file = private / ".env"
if not env_file.exists():
    values = {
        "APP_URL": "http://localhost:18012",
        "APP_KEY": "base64:" + base64.b64encode(secrets.token_bytes(32)).decode(),
        "APP_ENV": "production",
        "APP_DEBUG": "false",
        "REQUIRE_HTTPS": "false",
        "PDF_GENERATOR": "snappdf",
        "CACHE_DRIVER": "redis",
        "QUEUE_CONNECTION": "redis",
        "SESSION_DRIVER": "redis",
        "REDIS_HOST": "redis",
        "REDIS_PASSWORD": "null",
        "REDIS_PORT": "6379",
        "FILESYSTEM_DISK": "debian_docker",
        "DB_HOST": "mysql",
        "DB_PORT": "3306",
        "DB_DATABASE": "ninja_eval",
        "DB_USERNAME": "ninja_eval",
        "DB_PASSWORD": secrets.token_hex(24),
        "DB_ROOT_PASSWORD": secrets.token_hex(24),
        "DB_CONNECTION": "mysql",
        "IN_USER_EMAIL": "admin@invoice-eval.example",
        "IN_PASSWORD": secrets.token_hex(24),
        "MAIL_MAILER": "log",
        "MAIL_FROM_ADDRESS": "admin@invoice-eval.example",
        "MAIL_FROM_NAME": "Synthetic Invoice Evaluation",
        "IS_DOCKER": "true",
        "SCOUT_DRIVER": "null",
        "MCP_TOKEN_INTERMESH": secrets.token_hex(32),
        "INVOICE_NINJA_API_TOKEN": "",
    }
    with env_file.open("x") as output:
        env_file.chmod(0o600)
        output.write("\n".join(k + "=" + v for k, v in values.items()) + "\n")
env_file.chmod(0o600)
for filename in ("compose.json", "instanz.yaml"):
    shutil.copyfile(source / filename, private / filename)
shutil.copytree(source / "nginx", private / "nginx", dirs_exist_ok=True)

def docker(*args, capture=False):
    result = subprocess.run(
        ["docker", *args], cwd=private, check=True,
        capture_output=capture, text=True,
    )
    return result.stdout

docker("build", "-t", "invoice-eval-dss:f822b554c526",
       "https://github.com/DSS-AI/invoice-ninja-mcp.git#f822b554c52676a7e75953c65e2578d9c9fa89dc")
docker("compose", "-f", "compose.json", "up", "-d", "--wait", "--wait-timeout", "600",
       "mysql", "redis", "app", "nginx")
bootstrap = (
    '$c=App\\Models\\Company::firstOrFail(); '
    '$s=$c->settings; $s->name="Synthetic Invoice Evaluation"; '
    '$s->currency_id=(string)App\\Models\\Currency::where("code","EUR")->firstOrFail()->id; '
    '$c->settings=$s; $c->save(); '
    'echo "EVAL_TOKEN=".App\\Models\\CompanyToken::where("company_id",$c->id)->firstOrFail()->token;'
)
result = docker("compose", "-f", "compose.json", "exec", "-T", "-u", "www-data", "app",
                "php", "artisan", "tinker", "--execute=" + bootstrap, capture=True)
token = result.split("EVAL_TOKEN=", 1)[1].strip()
assert len(token) == 64
lines = [line for line in env_file.read_text().splitlines()
         if not line.startswith("INVOICE_NINJA_API_TOKEN=")]
env_file.write_text("\n".join(lines) + "\nINVOICE_NINJA_API_TOKEN=" + token + "\n")
docker("compose", "-f", "compose.json", "up", "-d", "--no-deps", "mcp")
subprocess.run([sys.executable, str(source / "seed-ninja.py"), str(private)], check=True)
image = json.loads(docker("image", "inspect", "invoice-eval-dss:f822b554c526", capture=True))[0]
(private / "mcp-image.json").write_text(json.dumps({"image_id": image["Id"],
    "repo_commit": "f822b554c52676a7e75953c65e2578d9c9fa89dc"}, indent=2) + "\n")
(private / "mcp-dependencies.txt").write_text(docker(
    "compose", "-f", "compose.json", "exec", "-T", "mcp", "pip", "freeze", capture=True))
print("Local synthetic stack ready. Credentials remain in the private deployment directory.")
