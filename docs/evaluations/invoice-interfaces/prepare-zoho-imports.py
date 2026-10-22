#!/usr/bin/env python3
"""Create synthetic CSVs using Zoho Invoice's downloaded import column names."""
import csv
import json
import sys
from pathlib import Path

fixture = json.loads(Path(__file__).with_name("fixtures.json").read_text())
private = Path(sys.argv[1]).expanduser().resolve()
names = {c["number"]: c["name"] for c in fixture["customers"]}
with (private / "zoho-customers.csv").open("w", newline="") as output:
    writer = csv.DictWriter(output, fieldnames=["Display Name", "Company Name", "EmailID", "Currency Code", "Notes"], lineterminator="\n")
    writer.writeheader()
    writer.writerows({"Display Name": c["name"], "Company Name": c["name"], "EmailID": c["email"],
                      "Currency Code": fixture["currency"], "Notes": "Synthetic eval customer " + c["number"]}
                     for c in fixture["customers"])
fields = ["Invoice Date", "Invoice Number", "Invoice Status", "Customer Name", "Due Date", "Currency Code",
          "Item Name", "Item Desc", "Quantity", "Item Price", "Notes"]
with (private / "zoho-invoices.csv").open("w", newline="") as output:
    writer = csv.DictWriter(output, fieldnames=fields, lineterminator="\n")
    writer.writeheader()
    writer.writerows({"Invoice Date": i["date"], "Invoice Number": i["number"],
                      "Invoice Status": i["status"].title(), "Customer Name": names[i["customer"]],
                      "Due Date": i["due_date"], "Currency Code": fixture["currency"],
                      "Item Name": "EVAL-SERVICE", "Item Desc": "Synthetic service", "Quantity": 1,
                      "Item Price": i["amount"], "Notes": "Synthetic evaluation fixture"}
                     for i in fixture["invoices"])
print("Prepared two customers and seven invoices. Record the two manual payments separately; importing does not record them.")
