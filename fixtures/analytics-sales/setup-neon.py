"""Load and verify only the authorized Free Neon synthetic sales project."""

import json
import os
from pathlib import Path
import ssl
import subprocess
from urllib.parse import unquote, urlsplit

FIXTURE = Path(__file__).resolve().parent
PRIVATE = Path.home() / ".intermesh/fixtures/analytics-sales-20261021"
state = json.loads((PRIVATE / "neon.json").read_text())
assert state["plan"] == "Free" and state["project_name"] == "analytics-sales-eval-20261021"
connection = urlsplit(state["owner_uri"])
assert connection.hostname.endswith(".aws.neon.tech")
assert connection.path == "/sales" and "-pooler" not in connection.hostname
passwords = dict(line.split("=", 1) for line in (FIXTURE / ".env").read_text().splitlines())
trusted_ca = Path(ssl.get_default_verify_paths().cafile).resolve()
assert trusted_ca.is_file()
env = {
    **os.environ,
    "PGHOST": connection.hostname,
    "PGPORT": "5432",
    "PGDATABASE": "sales",
    "PGUSER": unquote(connection.username),
    "PGPASSWORD": unquote(connection.password),
    "PGSSLMODE": "verify-full",
    "PGSSLROOTCERT": "/tmp/analytics-eval-ca.pem",
    "PGCHANNELBINDING": "require",
    "PGCONNECT_TIMEOUT": "20",
    "PGOPTIONS": "-c timezone=UTC",
    "LIGHTDASH_DB_PASSWORD": passwords["LIGHTDASH_DB_PASSWORD"],
    "METABASE_DB_PASSWORD": passwords["METABASE_DB_PASSWORD"],
}
image = "postgres@sha256:918e8e72b35b5370901965ce3da5a355c3537cb5e10c38e82c2b6f174b758334"
command = ["docker", "run", "--rm", "-i", "--mount",
           f"type=bind,source={trusted_ca},target=/tmp/analytics-eval-ca.pem,readonly"]
for name in (
    "PGHOST", "PGPORT", "PGDATABASE", "PGUSER", "PGPASSWORD", "PGSSLMODE",
    "PGSSLROOTCERT", "PGCHANNELBINDING", "PGCONNECT_TIMEOUT", "PGOPTIONS",
    "LIGHTDASH_DB_PASSWORD", "METABASE_DB_PASSWORD",
):
    command += ["--env", name]
command += [image, "psql", "-X", "-qAt", "--single-transaction", "-v", "ON_ERROR_STOP=1"]


def sql(text):
    result = subprocess.run(command, input=text, env=env, capture_output=True, text=True)
    if result.returncode:
        error = result.stderr
        for secret in [env["PGPASSWORD"], *passwords.values()]:
            error = error.replace(secret, "[redacted]")
        raise RuntimeError(error)
    return result.stdout.strip()


if sql("SELECT to_regclass('fixture_raw.orders') IS NOT NULL;") == "f":
    source = (FIXTURE / "fixture.sql").read_text()
    assert source.count("CREATE DATABASE metabase_app;") == 1
    sql(source.replace("CREATE DATABASE metabase_app;\n", ""))

verification = sql((FIXTURE / "verify.sql").read_text())
assert verification.splitlines()[-1] == "ec015edd420c3af5a1f9b86a81bbd692"
(PRIVATE / "neon-fixture-verification.txt").write_text(verification + "\n")
print(json.dumps({"project": state["project_name"], "plan": state["plan"],
                  "fixture": "15 rows verified", "monthly_revenue_cents": [2600000, 2800000],
                  "checksum": verification.splitlines()[-1], "tls": "verify-full",
                  "reader_privileges": "verified"}))
