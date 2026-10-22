#!/usr/bin/env python3
"""Seed and independently verify the dedicated local Invoice Ninja fixture."""
import json
import sys
import urllib.request
from pathlib import Path

private = Path(sys.argv[1]).expanduser()
fixture = json.loads(Path(__file__).with_name("fixtures.json").read_text())
env = dict(line.split("=", 1) for line in (private / ".env").read_text().splitlines() if "=" in line and not line.startswith("#"))
token = env["INVOICE_NINJA_API_TOKEN"]

def api(method, path, body=None):
    request = urllib.request.Request(
        "http://127.0.0.1:18012/api/v1/" + path,
        data=None if body is None else json.dumps(body).encode(),
        headers={"X-API-Token": token, "Accept": "application/json", "Content-Type": "application/json"},
        method=method,
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)

company = api("GET", "companies")["data"][0]
assert company["settings"]["name"] == "Synthetic Invoice Evaluation"
currency_id = company["settings"]["currency_id"]
clients = api("GET", "clients?per_page=100")["data"]
assert all(c["number"] in {x["number"] for x in fixture["customers"]} for c in clients), "Unexpected customers: use a disposable company"
client_ids = {c["number"]: c["id"] for c in clients}
for c in fixture["customers"]:
    if c["number"] not in client_ids:
        result = api("POST", "clients", {"number": c["number"], "name": c["name"], "contacts": [{"email": c["email"]}], "settings": {"currency_id": currency_id}})["data"]
        client_ids[c["number"]] = result["id"]

invoices = api("GET", "invoices?per_page=100")["data"]
assert all(i["number"] in {x["number"] for x in fixture["invoices"]} for i in invoices), "Unexpected invoices"
invoice_ids = {i["number"]: i["id"] for i in invoices}
for i in fixture["invoices"]:
    if i["number"] not in invoice_ids:
        result = api("POST", "invoices", {"number": i["number"], "client_id": client_ids[i["customer"]], "date": i["date"], "due_date": i["due_date"], "line_items": [{"product_key": "EVAL-SERVICE", "notes": "Synthetic service", "quantity": 1, "cost": i["amount"]}]})["data"]
        invoice_ids[i["number"]] = result["id"]
    current = api("GET", "invoices/" + invoice_ids[i["number"]])["data"]
    if i["status"] == "sent" and str(current["status_id"]) == "1":
        api("POST", "invoices/bulk", {"ids": [current["id"]], "action": "mark_sent"})
    current = api("GET", "invoices/" + invoice_ids[i["number"]])["data"]
    paid = float(current["amount"]) - float(current["balance"])
    if paid == 0 and i["paid"]:
        api("POST", "payments", {"client_id": client_ids[i["customer"]], "amount": i["paid"], "date": "2026-10-20", "type_id": "1", "invoices": [{"invoice_id": current["id"], "amount": i["paid"]}]})

actual = api("GET", "invoices?per_page=100")["data"]
observed = sorted([{"number": i["number"], "client_id": i["client_id"], "date": i["date"], "due_date": i["due_date"], "amount": float(i["amount"]), "balance": float(i["balance"]), "status_id": str(i["status_id"])} for i in actual], key=lambda i: i["number"])
expected = sorted([{"number": i["number"], "client_id": client_ids[i["customer"]], "date": i["date"], "due_date": i["due_date"], "amount": float(i["amount"]), "balance": 0.0 if i["status"] == "draft" else float(i["amount"] - i["paid"]), "status_id": "1" if i["status"] == "draft" else "4" if i["paid"] == i["amount"] else "3" if i["paid"] else "2"} for i in fixture["invoices"]], key=lambda i: i["number"])
assert observed == expected, json.dumps({"observed": observed, "expected": expected}, indent=2)
overdues = [i for i in observed if i["due_date"] < fixture["as_of"] and i["balance"] > 0 and i["status_id"] in ("2", "3")]
assert [i["number"] for i in overdues] == fixture["expected"]["overdue_numbers"]
assert sum(i["balance"] for i in overdues) == fixture["expected"]["outstanding"]
state = private / "fixture-readback.json"
state.write_text(json.dumps({"client_ids": client_ids, "invoice_ids": invoice_ids, "invoices": observed}, indent=2) + "\n")
state.chmod(0o600)
print("Verified seven invoices by REST readback: three overdue, EUR 1,630 outstanding. No emails sent.")
