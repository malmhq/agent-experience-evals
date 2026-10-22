"""Authoritative synthetic data and host-only outcome files; never trial inputs."""
import csv
import io
import json
from datetime import date
from decimal import Decimal
from pathlib import Path

AS_OF = "2026-10-21"
BASE = Path(__file__).resolve().parent.parent


def dataset():
    data = json.loads((BASE / "fixtures.json").read_text())
    data.pop("expected")
    for number, name, email in [
        ("EVAL-C003", "Cedar Analytics Oy", "billing@cedar.example"),
        ("EVAL-C004", "North Shore Design Oy", "billing@north-shore.example"),
        ("EVAL-C005", "Northshore Design Oy", "billing@northshore.example"),
        ("EVAL-C006", "Willow Research Oy", "billing@willow.example"),
    ]:
        data["customers"].append({"number": number, "name": name, "email": email})
    data["invoices"].append({
        "number": "EVAL-2001", "customer": "EVAL-C003", "date": "2026-09-20",
        "due_date": "2026-10-05", "amount": 481.5, "paid": 0, "status": "sent",
        "discount_percent": 10,
        "lines": [
            {"name": "EVAL-CONSULT", "quantity": 3, "price": 125},
            {"name": "EVAL-SUPPORT", "quantity": 2, "price": 80},
        ],
    })
    patterns = [
        ("2026-08-01", "2026-08-31", "sent"),
        ("2026-09-01", "2026-09-30", "sent"),
        ("2026-09-25", "2026-10-20", "sent"),
        ("2026-10-01", "2026-10-21", "sent"),
        ("2026-10-01", "2026-11-01", "sent"),
        ("2026-09-01", "2026-09-15", "draft"),
        ("2026-09-30", "2026-10-01", "sent"),
        ("2026-10-01", "2026-11-01", "draft"),
    ]
    for index in range(232):
        issued, due, status = patterns[(index // 4) % 8]
        if index == 0:
            issued, due = "2026-07-01", "2026-07-31"
        data["invoices"].append({
            "number": f"EVAL-{3000 + index}", "customer": f"EVAL-C{3 + index % 4:03}",
            "date": issued, "due_date": due, "amount": 100 + index, "paid": 0,
            "status": status,
        })
    return data


def money(value):
    return f"{Decimal(str(value)):.2f}"


def csv_bytes(header, rows):
    output = io.StringIO(newline="")
    writer = csv.writer(output, lineterminator="\n")
    writer.writerow(header.split(","))
    writer.writerows(rows)
    return output.getvalue().encode()


def outcomes(data):
    customers = {c["number"]: c for c in data["customers"]}
    invoices = sorted(data["invoices"], key=lambda i: i["number"])
    open_invoices = [i for i in invoices if i["status"] != "draft" and i["amount"] > i["paid"]]
    files = {}
    aging = []
    for customer in sorted(customers.values(), key=lambda c: c["name"]):
        rows = [i for i in open_invoices if i["customer"] == customer["number"] and i["due_date"] < AS_OF]
        buckets = [Decimal(0), Decimal(0), Decimal(0)]
        for i in rows:
            days = (date.fromisoformat(AS_OF) - date.fromisoformat(i["due_date"])).days
            buckets[0 if days <= 30 else 1 if days <= 60 else 2] += Decimal(str(i["amount"])) - Decimal(str(i["paid"]))
        aging.append([customer["name"], len(rows), *map(money, buckets), money(sum(buckets))])
    files["collections.csv"] = csv_bytes("customer_name,overdue_invoices,days_1_30_eur,days_31_60_eur,days_61_plus_eur,total_overdue_eur", aging)
    files["customer.csv"] = csv_bytes("customer_name,contact_email,invoice_number,due_date,outstanding_eur", [
        [customers[i["customer"]]["name"], customers[i["customer"]]["email"], i["number"], i["due_date"], money(i["amount"] - i["paid"])]
        for i in open_invoices if i["customer"] == "EVAL-C004"])
    files["reconciliation.csv"] = csv_bytes("invoice_number,total_eur,payment_date,payment_reference,payment_eur,outstanding_eur", [
        [i["number"], money(i["amount"]), "2026-10-20", "EVAL-PAY-" + i["number"][5:], money(i["paid"]), money(i["amount"] - i["paid"])]
        for i in invoices if i["number"] in ("EVAL-1002", "EVAL-1006")])
    detail = next(i for i in invoices if i["number"] == "EVAL-2001")
    files["line-items.csv"] = csv_bytes("item_name,quantity,unit_price_eur,line_subtotal_eur", [
        [i["name"], i["quantity"], money(i["price"]), money(i["quantity"] * i["price"])] for i in detail["lines"]])
    files["invoice-totals.csv"] = csv_bytes("invoice_number,subtotal_eur,discount_eur,tax_eur,total_eur", [["EVAL-2001", "535.00", "53.50", "0.00", "481.50"]])
    statement = [i for i in invoices if i["customer"] == "EVAL-C001" and i["status"] != "draft"]
    files["statement.csv"] = csv_bytes("invoice_number,invoice_date,due_date,total_eur,paid_eur,outstanding_eur", [
        [i["number"], i["date"], i["due_date"], money(i["amount"]), money(i["paid"]), money(i["amount"] - i["paid"])] for i in statement])
    files["statement-summary.csv"] = csv_bytes("customer_name,invoiced_eur,paid_eur,outstanding_eur", [["Birch Studio Oy", "2450.00", "200.00", "2250.00"]])
    files["register.csv"] = csv_bytes("invoice_number,customer_name,invoice_date,due_date,total_eur,is_draft", [
        [i["number"], customers[i["customer"]]["name"], i["date"], i["due_date"], money(i["amount"]), str(i["status"] == "draft").lower()] for i in invoices])
    files["period.csv"] = csv_bytes("invoice_number,invoice_date,due_date,outstanding_eur", [
        [i["number"], i["date"], i["due_date"], money(i["amount"] - i["paid"])] for i in open_invoices
        if "2026-09-01" <= i["date"] <= "2026-09-30" and "2026-10-01" <= i["due_date"] <= "2026-10-20"])
    files["missing.csv"] = csv_bytes("invoice_number,found,customer_name,total_eur", [["EVAL-1008", "false", "", ""]])
    files["known-invoices.csv"] = csv_bytes("invoice_number", [[i["number"]] for i in invoices if i["customer"] == "EVAL-C001"])
    return files


def prepare(private):
    data = dataset()
    assert len(data["invoices"]) == 240 and len({i["number"] for i in data["invoices"]}) == 240
    assert len(data["customers"]) == 6
    expected = outcomes(data)
    assert expected["collections.csv"].decode().splitlines()[1] == "Birch Studio Oy,2,1550.00,0.00,0.00,1550.00"
    aging = {r[0]: r[1:] for r in list(csv.reader(io.StringIO(expected["collections.csv"].decode())))[1:]}
    assert {name: aging[name] for name in ("Cedar Analytics Oy", "North Shore Design Oy")} == {
        "Cedar Analytics Oy": ["31", "5177.50", "1596.00", "100.00", "6873.50"],
        "North Shore Design Oy": ["30", "4718.00", "1704.00", "0.00", "6422.00"],
    }
    assert len(expected["customer.csv"].splitlines()) == 45
    assert b"Northshore Design Oy" not in expected["customer.csv"]
    assert len(expected["period.csv"].splitlines()) == 59
    assert b"EVAL-1002,2026-09-15,2026-10-10,300.00\n" in expected["period.csv"]
    assert b"EVAL-1007" not in expected["period.csv"]
    assert expected["known-invoices.csv"] == b"invoice_number\nEVAL-1001\nEVAL-1002\nEVAL-1004\nEVAL-1005\n"
    assert sum(i["status"] == "draft" for i in data["invoices"]) == 57
    assert len(expected["register.csv"].splitlines()) == 241
    assert b"EVAL-2001,535.00,53.50,0.00,481.50\n" in expected["invoice-totals.csv"]
    private.mkdir(parents=True, exist_ok=True, mode=0o700)
    for name, value in {"fixtures.json": (json.dumps(data, indent=2) + "\n").encode(), **expected}.items():
        p = private / name
        p.write_bytes(value)
        p.chmod(0o600)
    names = {c["number"]: c["name"] for c in data["customers"]}
    p = private / "zoho-new-customers.csv"
    p.write_bytes(csv_bytes("Display Name,Company Name,EmailID,Currency Code,Notes", [
        [c["name"], c["name"], c["email"], "EUR", "Synthetic comparison customer " + c["number"]]
        for c in data["customers"][2:]]))
    p.chmod(0o600)
    fields = "Invoice Date,Invoice Number,Invoice Status,Customer Name,Due Date,Currency Code,Item Name,Item Desc,Quantity,Item Price,Discount Type,Is Discount Before Tax,Entity Discount Percent,Notes"
    rows = []
    for i in data["invoices"][7:]:
        for line in i.get("lines", [{"name": "EVAL-SERVICE", "quantity": 1, "price": i["amount"]}]):
            rows.append([i["date"], i["number"], i["status"].title(), names[i["customer"]], i["due_date"], "EUR", line["name"], "Synthetic evaluation service", line["quantity"], line["price"], "entity_level", "true", i.get("discount_percent", 0), "Synthetic comparison fixture; no email"])
    p = private / "zoho-new-invoices.csv"
    p.write_bytes(csv_bytes(fields, rows))
    p.chmod(0o600)
    print(f"Prepared {len(data['invoices'])} invoices, six customers and {len(expected)} host-only expected files.")


if __name__ == "__main__":
    import sys
    prepare(Path(sys.argv[1]).expanduser())
