"""Extend only the dedicated synthetic company; preserve the original seven invoices."""
import json
import sys
import urllib.request
from pathlib import Path

from fixtures import dataset

private = Path(sys.argv[1]).expanduser()
data = dataset()
env = dict(line.split("=", 1) for line in (private / ".env").read_text().splitlines() if "=" in line and not line.startswith("#"))


def api(method, path, body=None):
    request = urllib.request.Request("http://127.0.0.1:18012/api/v1/" + path,
        data=None if body is None else json.dumps(body).encode(), method=method,
        headers={"X-API-Token": env["INVOICE_NINJA_API_TOKEN"], "Accept": "application/json", "Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)


company = api("GET", "companies")["data"][0]
assert company["settings"]["name"] == "Synthetic Invoice Evaluation"
clients = api("GET", "clients?per_page=500")["data"]
assert {c["number"] for c in clients} <= {c["number"] for c in data["customers"]}
ids = {c["number"]: c["id"] for c in clients}
for c in data["customers"]:
    if c["number"] not in ids:
        ids[c["number"]] = api("POST", "clients", {"number": c["number"], "name": c["name"], "contacts": [{"email": c["email"]}], "settings": {"currency_id": company["settings"]["currency_id"]}})["data"]["id"]
invoices = api("GET", "invoices?per_page=500")["data"]
assert {i["number"] for i in invoices} <= {i["number"] for i in data["invoices"]}
existing = {i["number"]: i for i in invoices}
sent = []
for i in data["invoices"]:
    if i["number"] not in existing:
        lines = i.get("lines", [{"name": "EVAL-SERVICE", "quantity": 1, "price": i["amount"]}])
        existing[i["number"]] = api("POST", "invoices", {
            "number": i["number"], "client_id": ids[i["customer"]], "date": i["date"], "due_date": i["due_date"],
            "discount": i.get("discount_percent", 0), "is_amount_discount": False,
            "line_items": [{"product_key": line["name"], "notes": "Synthetic evaluation service", "quantity": line["quantity"], "cost": line["price"]} for line in lines],
        })["data"]
    current = existing[i["number"]]
    assert float(current["amount"]) == i["amount"], i["number"]
    if i["status"] == "sent" and str(current["status_id"]) == "1":
        sent.append(current["id"])
if sent:
    api("POST", "invoices/bulk", {"ids": sent, "action": "mark_sent"})
payments = api("GET", "payments?per_page=500")["data"]
for payment in payments:
    number = next((i["number"] for i in data["invoices"] if existing[i["number"]]["id"] in {p["invoice_id"] for p in payment["paymentables"]}), None)
    assert number in ("EVAL-1002", "EVAL-1006"), "Unexpected payment"
    reference = "EVAL-PAY-" + number[5:]
    if payment["transaction_reference"] != reference:
        api("PUT", "payments/" + payment["id"], {"transaction_reference": reference})
actual = api("GET", "invoices?per_page=500")["data"]
observed = sorted([{"number": i["number"], "client_id": i["client_id"], "date": i["date"], "due_date": i["due_date"], "amount": float(i["amount"]), "balance": float(i["balance"]), "draft": str(i["status_id"]) == "1"} for i in actual], key=lambda i: i["number"])
expected = sorted([{"number": i["number"], "client_id": ids[i["customer"]], "date": i["date"], "due_date": i["due_date"], "amount": float(i["amount"]), "balance": 0.0 if i["status"] == "draft" else float(i["amount"] - i["paid"]), "draft": i["status"] == "draft"} for i in data["invoices"]], key=lambda i: i["number"])
assert observed == expected, "Invoice Ninja fixture readback differs"
p = private / "comparison" / "ninja-rest-readback.json"
p.write_text(json.dumps({"invoices": actual, "clients": api("GET", "clients?per_page=500")["data"]}, indent=2))
p.chmod(0o600)
print(f"Verified {len(actual)} Invoice Ninja invoices by REST; no email or payment creation.")
