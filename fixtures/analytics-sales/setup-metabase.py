"""Prepare only the isolated Compose instance; never starts an evaluation."""

import json
import os
from pathlib import Path
import secrets
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[2]
FIXTURE = Path(__file__).resolve().parent
EVAL = ROOT / ".intermesh/evaluations/metabase-2026-10-21T145541Z"
PRIVATE = Path.home() / ".intermesh/fixtures/analytics-sales-20261021"
PRIVATE.mkdir(parents=True, exist_ok=True, mode=0o700)
STATE = PRIVATE / "metabase.json"


def save(state):
    fd = os.open(STATE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as stream:
        json.dump(state, stream)


def api(method, path, body=None, session=None):
    headers = {"Content-Type": "application/json"}
    if session:
        headers["X-Metabase-Session"] = session
    request = Request(
        "http://127.0.0.1:13039" + path,
        data=json.dumps(body).encode() if body is not None else None,
        headers=headers,
        method=method,
    )
    try:
        with urlopen(request, timeout=120) as response:
            content = response.read()
            return json.loads(content) if content else None
    except HTTPError as error:
        raise RuntimeError(f"{method} {path}: HTTP {error.code}; credentials omitted") from None


state = json.loads(STATE.read_text()) if STATE.exists() else {
    "admin_password": secrets.token_urlsafe(32) + "aA1!",
}
save(state)
props = api("GET", "/api/session/properties")
assert props["version"]["tag"] == "v0.64.1", "Unexpected Metabase release"
if not props["has-user-setup"]:
    api("POST", "/api/setup", {
        "token": props["setup-token"],
        "user": {"email": "admin@analytics-eval.invalid", "password": state["admin_password"],
                 "first_name": "Fixture", "last_name": "Admin"},
        "prefs": {"site_name": "Synthetic sales comparison"},
    })
admin = api("POST", "/api/session", {
    "username": "admin@analytics-eval.invalid", "password": state["admin_password"],
})["id"]
for key, value in [("report-timezone", "UTC"), ("mcp-enabled%3F", True),
                   ("ai-features-enabled%3F", True), ("mcp-execute-sql-enabled", True)]:
    api("PUT", "/api/setting/" + key, {"value": value}, admin)

env = dict(line.split("=", 1) for line in (FIXTURE / ".env").read_text().splitlines())
databases = api("GET", "/api/database", session=admin)["data"]
for sample in databases:
    if sample.get("is_sample") and sample["name"] == "Sample Database":
        api("DELETE", f"/api/database/{sample['id']}", session=admin)
database = next((db for db in databases if db["name"] == "Synthetic sales"), None)
if database is None:
    database = api("POST", "/api/database", {
        "name": "Synthetic sales", "engine": "postgres", "is_full_sync": True,
        "details": {"host": "postgres", "port": 5432, "dbname": "sales",
                    "user": "metabase_reader", "password": env["METABASE_DB_PASSWORD"], "ssl": False},
    }, admin)
db_id = database["id"]
api("POST", f"/api/database/{db_id}/sync_schema", {}, admin)
table = None
for _ in range(60):
    metadata = api("GET", f"/api/database/{db_id}/metadata", session=admin)
    table = next((t for t in metadata["tables"] if t["schema"] == "analytics" and t["name"] == "fct_orders"), None)
    if table and len(table["fields"]) >= 14:
        break
    time.sleep(2)
assert table, "Synthetic orders metadata not synchronized"
fields = {field["name"]: field["id"] for field in table["fields"]}
collections = api("GET", "/api/collection", session=admin)
collection = next((c for c in collections if c["name"] == "Sales comparison"), None)
if collection is None:
    collection = api("POST", "/api/collection", {"name": "Sales comparison"}, admin)
description = ("Gross minus discounts and refunds, only paid non-test EUR orders, attributed to original UTC order date. "
               "Excludes tax and shipping; no FX conversion. Region is a query filter.")
api("PUT", f"/api/table/{table['id']}", {
    "display_name": "Orders", "description": description + " One row per order; channel and customer_id support breakdowns, order_id supports records.",
}, admin)
for name, field_description in {
    "order_date_utc": "Original order date in UTC; use half-open calendar-month boundaries.",
    "net_amount": "Gross minus discounts and refunds, in row currency. Net revenue EUR includes only paid, non-test EUR rows.",
}.items():
    api("PUT", f"/api/field/{fields[name]}", {"description": field_description}, admin)
cards = api("GET", "/api/card", session=admin)
metric_ids = {}
for name, field, metric_description in [
    ("Net revenue EUR", "net_amount", description),
    ("Gross revenue EUR", "gross_amount", "Gross amount before discounts/refunds, paid non-test EUR orders. Use Net revenue EUR for net sales."),
]:
    card = next((c for c in cards if c["name"] == name and c.get("collection_id") == collection["id"]), None)
    if card is None:
        card = api("POST", "/api/card", {
            "name": name, "type": "metric", "description": metric_description,
            "collection_id": collection["id"], "display": "scalar", "visualization_settings": {},
            "dataset_query": {"database": db_id, "type": "query", "query": {
                "source-table": table["id"], "aggregation": [["sum", ["field", fields[field], None]]],
                "filter": ["and", ["=", ["field", fields["status"], None], "paid"],
                           ["=", ["field", fields["is_test"], None], False],
                           ["=", ["field", fields["currency"], None], "EUR"]],
            }},
        }, admin)
    metric_ids[name] = card["id"]

session = admin
assert api("GET", "/api/user/current", session=session)["is_superuser"]
env_file = EVAL / ".env"
existing = env_file.read_text().splitlines() if env_file.exists() else []
lines = [line for line in existing if not line.startswith("METABASE_SESSION=")]
fd = os.open(env_file, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, "w") as stream:
    stream.write("\n".join(lines + ["METABASE_SESSION=" + session]) + "\n")
state.update(database_id=db_id, table_id=table["id"], collection_id=collection["id"], metric_ids=metric_ids,
             field_ids=fields, evaluation_identity="admin")
save(state)
print(json.dumps({"version": props["version"], "database_id": db_id, "table_id": table["id"],
                  "metric_ids": metric_ids, "evaluation_is_admin": True, "credentials": "saved privately"}))
