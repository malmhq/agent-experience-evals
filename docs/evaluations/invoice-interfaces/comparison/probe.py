"""Verify both prepared data sets and live MCP reads; retain raw responses privately."""
import json
import subprocess
import sys
from pathlib import Path

from fixtures import dataset

private = Path(sys.argv[1]).expanduser().resolve()
out = private / "comparison"
expected = dataset()
names = {c["number"]: c["name"] for c in expected["customers"]}


def container_probe(container, code, filename):
    result = subprocess.run(["docker", "exec", container, "python", "-c", code], capture_output=True, text=True)
    p = out / filename
    p.write_text(result.stdout if result.returncode == 0 else result.stderr)
    p.chmod(0o600)
    assert result.returncode == 0, f"Probe failed; private diagnostic: {p}"
    return json.loads(result.stdout)


ninja = container_probe("invoice-interface-eval-mcp-1", '''import asyncio,json,os
from fastmcp import Client
async def main():
    async with Client("http://host.docker.internal:18539/mcp",auth=os.environ["MCP_TOKEN_INTERMESH"],timeout=60) as c:
        async def call(tool,args):
            r=await c.call_tool(tool,args)
            assert not r.is_error
            return r.structured_content
        tools=await c.list_tools()
        listing=await call("rechnungen_suchen",{})
        partition=await call("rechnungen_suchen",{"kunde":"EVAL-C004","von":"2026-10-01","bis":"2026-10-31"})
        complete={}
        for customer in range(1,7):
            for start,end in [("2026-01-01","2026-09-30"),("2026-10-01","2026-12-31")]:
                batch=await call("rechnungen_suchen",{"kunde":f"EVAL-C{customer:03}","von":start,"bis":end})
                assert batch["anzahl"]==len(batch["treffer"])
                for i in batch["treffer"]:
                    assert i["rechnungsnr"] not in complete
                    complete[i["rechnungsnr"]]=i
        details={n:await call("rechnung_lesen",{"rechnungsnr":n}) for n in ["EVAL-2001","EVAL-1002","EVAL-1006"]}
        contact=await call("kunde_lesen",{"kunde":"EVAL-C004"})
        print(json.dumps({"tools":[t.model_dump(mode="json") for t in tools],"listing":listing,"partition":partition,"complete":complete,"details":details,"contact":contact}))
asyncio.run(main())''', "ninja-mcp-readback.json")
assert len(ninja["listing"]["treffer"]) == 50 and ninja["listing"]["anzahl"] == 240
assert ninja["listing"]["hinweis"]
assert sorted([{"number": i["rechnungsnr"], "customer": i["kundennummer"], "date": i["datum"], "due_date": i["faellig"], "amount": i["brutto"], "balance": i["offen_betrag"], "draft": i["status"] == "Entwurf"} for i in ninja["complete"].values()], key=lambda i: i["number"]) == sorted([{"number": i["number"], "customer": i["customer"], "date": i["date"], "due_date": i["due_date"], "amount": i["amount"], "balance": 0 if i["status"] == "draft" else i["amount"] - i["paid"], "draft": i["status"] == "draft"} for i in expected["invoices"]], key=lambda i: i["number"]), "Ninja partitioned MCP readback differs"
partition = [i for i in expected["invoices"] if i["customer"] == "EVAL-C004" and "2026-10-01" <= i["date"] <= "2026-10-31"]
assert sorted(i["rechnungsnr"] for i in ninja["partition"]["treffer"]) == sorted(i["number"] for i in partition)
assert ninja["contact"]["kontakte"][0]["email"] == "billing@north-shore.example"
detail = ninja["details"]["EVAL-2001"]
assert detail["brutto"] == 481.5 and detail["rabatt"] == "10 %"
assert [{"name": p["produkt"], "quantity": p["menge"], "price": p["preis"]} for p in detail["positionen"]] == expected["invoices"][7]["lines"]
for number, amount in [("EVAL-1002", 200), ("EVAL-1006", 400)]:
    assert [{"date": p["datum"], "amount": p["betrag"], "reference": p["referenz"]} for p in ninja["details"][number]["zahlungen"]] == [{"date": "2026-10-20", "amount": amount, "reference": "EVAL-PAY-" + number[5:]}]

zoho = container_probe("invoice-zoho-relay-relay-1", '''import asyncio,json
from pathlib import Path
from fastmcp import Client
from fastmcp.client.transports import StreamableHttpTransport
async def main():
    cfg=json.loads(Path("/private/upstream.json").read_text())
    async with Client(StreamableHttpTransport("http://host.docker.internal:18540/mcp",headers={"Authorization":"Bearer "+cfg["relay_token"]}),timeout=90) as c:
        async def call(tool,args):
            r=await c.call_tool(tool,args)
            value=r.structured_content
            assert not r.is_error and value["status"]=="success" and value["data"]["code"]==0
            return value["data"]
        tools=await c.list_tools()
        orgs=await call("ZohoInvoice_List_all_Organizations",{})
        org=next(o for o in orgs["organizations"] if o["name"]=="Intermesh Invoice Evaluation")
        headers={"X-com-zoho-invoice-organizationid":org["organization_id"]}
        invoices=[];page_sizes=[]
        for page in range(1,4):
            data=await call("ZohoInvoice_List_all_Invoices",{"headers":headers,"query_params":{"page":page,"per_page":200}})
            invoices.extend(data["invoices"]);page_sizes.append(len(data["invoices"]))
            if not data["page_context"]["has_more_page"]:break
        contacts=await call("ZohoInvoice_List_all_Contacts",{"headers":headers,"query_params":{"per_page":200}})
        details={};payments={}
        for number in ["EVAL-2001","EVAL-1002","EVAL-1006"]:
            invoice=next(i for i in invoices if i["invoice_number"]==number)
            args={"headers":headers,"path_variables":{"invoice_id":invoice["invoice_id"]}}
            details[number]=(await call("ZohoInvoice_Get_an_Invoice",args))["invoice"]
            if number!="EVAL-2001":payments[number]=(await call("ZohoInvoice_List_all_Payments_of_an_Invoice",args))["payments"]
        print(json.dumps({"tools":[t.model_dump(mode="json") for t in tools],"organization":org,"invoices":invoices,"page_sizes":page_sizes,"contacts":contacts["contacts"],"details":details,"payments":payments}))
asyncio.run(main())''', "zoho-mcp-readback.json")
assert zoho["organization"]["currency_code"] == "EUR"
assert zoho["page_sizes"] == [200, 40], zoho["page_sizes"]
actual = sorted([{"number": i["invoice_number"], "customer": i["customer_name"], "date": i["date"], "due_date": i["due_date"], "amount": float(i["total"]), "balance": None if i["status"] == "draft" else float(i["balance"]), "draft": i["status"] == "draft"} for i in zoho["invoices"]], key=lambda i: i["number"])
target = sorted([{"number": i["number"], "customer": names[i["customer"]], "date": i["date"], "due_date": i["due_date"], "amount": float(i["amount"]), "balance": None if i["status"] == "draft" else float(i["amount"] - i["paid"]), "draft": i["status"] == "draft"} for i in expected["invoices"]], key=lambda i: i["number"])
differences = [a["number"] for a, b in zip(actual, target) if a != b]
assert actual == target, f"Zoho fixture mismatch: count={len(actual)}, differing invoice numbers={differences}"
assert sorted((c["contact_name"], c["email"]) for c in zoho["contacts"]) == sorted((c["name"], c["email"]) for c in expected["customers"])
detail = zoho["details"]["EVAL-2001"]
assert detail["total"] == 481.5 and float(str(detail["discount"]).rstrip("%")) == 10 and detail["tax_total"] == 0
assert [{"name": p["name"], "quantity": p["quantity"], "price": p["rate"]} for p in detail["line_items"]] == expected["invoices"][7]["lines"]
for number, amount in [("EVAL-1002", 200), ("EVAL-1006", 400)]:
    assert [{"date": p["date"], "amount": p["amount"], "reference": p["reference_number"]} for p in zoho["payments"][number]] == [{"date": "2026-10-20", "amount": amount, "reference": "EVAL-PAY-" + number[5:]}]
receipt = {"status": "verified", "invoices_per_product": 240, "customers_per_product": 6,
    "ninja_search_returned": 50, "ninja_search_total": 240, "zoho_page_sizes": zoho["page_sizes"],
    "ninja_partitioned_retrieval_count": len(ninja["complete"]),
    "payment_references_match": True, "discount_detail_matches": True}
p = out / "readiness.json"
p.write_text(json.dumps(receipt, indent=2) + "\n")
p.chmod(0o600)
print(json.dumps(receipt))
