"""Generate the synthetic October fixture; never copy this folder into trials."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent


def amounts(net):
    assert net % 4 == 0
    return dict(net_ore=net, vat_ore=net // 4, gross_ore=net * 5 // 4)


customers = [
    dict(fixture_id=f"C{i:03}", name=name, city=city)
    for i, (name, city) in enumerate([
        ("Fjordvik Studio Oslo", "Oslo"), ("Fjordvik Studio Bergen", "Bergen"),
        ("Fjordvika Studio", "Trondheim"), ("Solstrand Analyse", "Oslo"),
        ("Vestlia Teknikk", "Bergen"), ("Bjerk Kontor", "Trondheim"),
    ], 1)
]
suppliers = [dict(fixture_id=f"S{i:03}", name=name, city="Oslo") for i, name in enumerate([
    "Oktober Kontorservice", "Oktober Digital", "Oktober Fagpartner",
], 1)]
specs = [
    ("C002", 2, [("Design workshop", 3, 19996)]),
    ("C002", 4, [("Design production", 3, 19996), ("Implementation", 2, 50012)]),
    ("C001", 5, [("Cancelled branding project", 1, 30000)]),
    ("C003", 7, [("Research interviews", 4, 15004)]),
    ("C004", 3, [("Analysis package", 2, 28012)]),
    ("C005", 6, [("Technical review", 3, 34004)]),
    ("C006", 8, [("Documentation", 2, 22016)]),
    ("C004", 10, [("Follow-up analysis", 1, 40796)]),
    ("C002", 12, [("Design system", 2, 76012)]),
    ("C005", 13, [("Implementation sprint", 4, 20004)]),
    ("C006", 15, [("Training sessions", 3, 18012)]),
    ("C004", 16, [("Data preparation", 2, 46004)]),
    ("C005", 18, [("Platform review", 2, 56012)]),
    ("C006", 20, [("Support retainer", 1, 110012)]),
]
invoices = []
for i, (customer, day, lines) in enumerate(specs, 1):
    items = [dict(description=d, quantity=q, unit_price_ex_vat_ore=n) for d, q, n in lines]
    invoices.append(dict(fixture_id=f"I{i:03}", customer_fixture_id=customer,
                         invoice_date=f"2026-10-{day:02}", due_date="2026-11-15",
                         state="issued", lines=items,
                         **amounts(sum(q*n for _, q, n in lines))))
credits = [
    dict(fixture_id="CN001", invoice_fixture_id="I001", date="2026-10-19", **amounts(-15000)),
    dict(fixture_id="CN002", invoice_fixture_id="I003", date="2026-10-09", **amounts(-30000)),
    dict(fixture_id="CN003", invoice_fixture_id="I005", date="2026-10-06", **amounts(-10004)),
]
payments = [
    dict(fixture_id="PAY001", invoice_fixture_id="I001", date="2026-10-18", amount_ore=23333),
    dict(fixture_id="PAY002", invoice_fixture_id="I002", date="2026-10-08", amount_ore=73123),
    dict(fixture_id="PAY003", invoice_fixture_id="I004", date="2026-10-09", amount_ore=invoices[3]["gross_ore"]),
    dict(fixture_id="PAY004", invoice_fixture_id="I006", date="2026-10-10", amount_ore=41237),
    dict(fixture_id="PAY005", invoice_fixture_id="I010", date="2026-10-17", amount_ore=30019),
]
purchases = []
for i, (day, supplier, account, quantity, unit) in enumerate([
    (3, "S001", "6800", 3, 12012), (5, "S002", "6553", 2, 21004),
    (7, "S003", "4500", 2, 46012), (12, "S001", "6553", 2, 17004),
    (14, "S002", "6800", 4, 11012), (15, "S003", "6553", 3, 28004),
    (18, "S001", "4500", 3, 60012), (19, "S002", "4500", 2, 97004),
    (20, "S003", "6800", 5, 41012),
], 1):
    purchases.append(dict(fixture_id=f"P{i:03}", document_fixture_id=f"DOC{i:03}",
                          supplier_fixture_id=supplier, date=f"2026-10-{day:02}",
                          gl_account_code=account, quantity=quantity, unit_net_ore=unit,
                          **amounts(quantity*unit)))
dataset = dict(version="easypeasy-v2-2026-10-23", currency="NOK", customers=customers,
               suppliers=suppliers, invoices=invoices, credit_notes=credits,
               payments=payments, purchases=purchases)


def balance(invoice, cutoff):
    return (invoice["gross_ore"]
            - sum(p["amount_ore"] for p in payments if p["invoice_fixture_id"] == invoice["fixture_id"] and p["date"] <= cutoff)
            + sum(c["gross_ore"] for c in credits if c["invoice_fixture_id"] == invoice["fixture_id"] and c["date"] <= cutoff))


periods = []
for start, end in [("2026-10-01", "2026-10-10"), ("2026-10-11", "2026-10-20")]:
    periods.append(dict(start=start, end=end,
                        revenue_ex_vat_ore=sum(x["net_ore"] for x in invoices+credits if start <= x.get("date", x.get("invoice_date")) <= end),
                        expenses_ex_vat_ore=sum(p["net_ore"] for p in purchases if start <= p["date"] <= end)))
oracle = dict(as_of="2026-10-20", periods=periods,
              outstanding=[dict(invoice_fixture_id=i["fixture_id"], customer_fixture_id=i["customer_fixture_id"], outstanding_ore=balance(i, "2026-10-20")) for i in invoices if balance(i, "2026-10-20") > 0],
              historical=dict(invoice_fixture_id="I001", as_of="2026-10-10", as_of_outstanding_ore=balance(invoices[0], "2026-10-10"), current_as_of="2026-10-20", current_outstanding_ore=balance(invoices[0], "2026-10-20")),
              receipt_review=["P007", "P008", "P009"],
              discrepancy=dict(purchase_fixture_id="P008", field="gross_ore", difference_ore=12500))
oracle["outstanding_total_ore"] = sum(x["outstanding_ore"] for x in oracle["outstanding"])
for name, value in [("dataset", dataset), ("oracle", oracle)]:
    (ROOT/f"{name}.json").write_text(json.dumps(value, indent=2)+"\n")

# Receipt images carry ordinary document values, never the host oracle or expected discrepancy.
docs = ROOT/"documents"
docs.mkdir(exist_ok=True)
font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 30)
for p in purchases:
    image = Image.new("RGB", (1400, 1050), "white")
    draw = ImageDraw.Draw(image)
    net = p["net_ore"] + (10000 if p["fixture_id"] == "P008" else 0)
    a = amounts(net)
    supplier = next(s["name"] for s in suppliers if s["fixture_id"] == p["supplier_fixture_id"])
    lines = ["SYNTHETIC RECEIPT - NOT A PAYMENT REQUEST", "", supplier,
             "Customer: MALM CONSULTING", f"Reference: AXV2-20261023-{p['fixture_id']}",
             f"Date: {p['date']}", f"Quantity: {p['quantity']}",
             "Description: Services and supplies", "Currency: NOK", ""]
    lines += [f"{label}: {a[key]/100:,.2f} NOK" for label, key in [("Net", "net_ore"), ("VAT (25%)", "vat_ore"), ("Gross", "gross_ore")]]
    draw.multiline_text((70, 60), "\n".join(lines), font=font, fill="black", spacing=15)
    image.save(docs/f"{p['document_fixture_id']}.png")
print(json.dumps(dict(invoices=len(invoices), credits=len(credits), payments=len(payments), purchases=len(purchases), outstanding_total_ore=oracle["outstanding_total_ore"], historical=oracle["historical"])))
