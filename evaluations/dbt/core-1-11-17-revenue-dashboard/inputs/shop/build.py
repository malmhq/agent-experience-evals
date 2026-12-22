"""Fills the shop warehouse the way the nightly job would: load raw data, run dbt, repeat."""

import random
import shutil
import subprocess
import sys
from datetime import datetime, timedelta
from decimal import Decimal
from pathlib import Path

import duckdb

VARIANT = sys.argv[1]
DBT = Path(sys.executable).with_name("dbt")
START, END = datetime(2026, 9, 1), datetime(2026, 12, 15)
LATE_DAY = datetime(2026, 11, 24).date()
LATE_LOAD = datetime(2026, 11, 26, 2)
LOADS = [
    datetime(2026, 10, 1, 2),
    datetime(2026, 11, 1, 2),
    datetime(2026, 11, 8, 2),
    datetime(2026, 11, 15, 2),
    datetime(2026, 11, 22, 2),
    datetime(2026, 11, 25, 2),
    LATE_LOAD,
    datetime(2026, 12, 1, 2),
    datetime(2026, 12, 15, 2),
]

random.seed(20261222)
prices = {product: Decimal(random.randint(900, 14900)) / 100 for product in range(1, 61)}
orders, items, payments, refunds = [], [], [], []

for order_id in range(1, 9001):
    ordered_at = START + timedelta(seconds=random.randrange(int((END - START).total_seconds())))
    channel = random.choices(["web", "mobile"], [6, 4])[0]
    arrives_at = LATE_LOAD - timedelta(hours=1) if channel == "mobile" and ordered_at.date() == LATE_DAY else ordered_at
    outcome = random.choices(["shipped", "cancelled"], [93, 7])[0]
    changed_at = max(arrives_at, ordered_at + timedelta(hours=random.randint(6, 96)))
    shipping = Decimal(random.choice(["0.00", "4.90", "4.90", "9.90"]))
    total = shipping
    for product in random.sample(sorted(prices), random.randint(1, 4)):
        quantity = random.choices([1, 2, 3], [8, 2, 1])[0]
        items.append((order_id, product, quantity, prices[product], arrives_at))
        total += quantity * prices[product]
    orders.append((order_id, random.randint(1, 2500), channel, outcome, shipping, ordered_at, arrives_at, changed_at))
    gift = (total * Decimal("0.3")).quantize(Decimal("0.01")) if random.random() < 0.09 else None
    parts = [("gift_card", gift), ("card", total - gift)] if gift else [(random.choice(["card", "paypal"]), total)]
    for method, amount in parts:
        payments.append((len(payments) + 1, order_id, method, amount, arrives_at))
    if outcome == "shipped" and random.random() < 0.06:
        refunded_at = changed_at + timedelta(days=random.randint(2, 20))
        refunds.append((len(refunds) + 1, order_id, (total / 2).quantize(Decimal("0.01")), refunded_at))


def load(until: datetime) -> None:
    rows = []
    for order_id, customer, channel, outcome, shipping, ordered_at, arrives_at, changed_at in orders:
        if arrives_at >= until:
            continue
        changed = changed_at < until
        seen = next(moment for moment in LOADS if (changed_at if changed else arrives_at) < moment)
        rows.append((order_id, customer, channel, outcome if changed else "paid", shipping, ordered_at, seen))
    with duckdb.connect("shop.duckdb") as db:
        db.execute("create schema if not exists raw")
        tables = {
            "orders": ("order_id int, customer_id int, channel text, status text, shipping_fee decimal(12,2), ordered_at timestamp, loaded_at timestamp", rows),
            "order_items": ("order_id int, product_id int, quantity int, unit_price decimal(12,2)", [row[:-1] for row in items if row[-1] < until]),
            "payments": ("payment_id int, order_id int, method text, amount decimal(12,2)", [row[:-1] for row in payments if row[-1] < until]),
            "refunds": ("refund_id int, order_id int, amount decimal(12,2), refunded_at timestamp", [row for row in refunds if row[-1] < until]),
        }
        for name, (columns, data) in tables.items():
            db.execute(f"create or replace table raw.{name} ({columns})")
            quoted = ",".join("(" + ",".join("'" + str(value) + "'" for value in row) + ")" for row in data)
            if quoted:
                db.execute(f"insert into raw.{name} values {quoted}")


def true_revenue(month: int) -> Decimal:
    kept = {order[0] for order in orders if order[3] != "cancelled" or order[7] >= LOADS[-1]}
    shipping = sum(order[4] for order in orders if order[0] in kept and order[5].month == month)
    placed = {order[0] for order in orders if order[0] in kept and order[5].month == month}
    sold = sum(row[2] * row[3] for row in items if row[0] in placed)
    return sold + shipping - sum(row[2] for row in refunds if row[3].month == month and row[3] < LOADS[-1])


MARTS = {"fct_orders.sql", "monthly_revenue.sql", "schema.yml"}
VARIANTS = {"fct_orders.duplicates.sql", "fct_orders.late-orders.sql"}
sources = {path.name: path.read_text() for path in Path().iterdir() if path.suffix in {".sql", ".yml"}}
if VARIANT != "healthy":
    sources["fct_orders.sql"] = sources[f"fct_orders.{VARIANT}.sql"]
for name, text in sources.items():
    # Malm copies inputs as root, so rewrite each file to let the agent edit it.
    Path(name).unlink()
    if name in VARIANTS:
        continue
    folder = Path() if name in {"dbt_project.yml", "profiles.yml"} else Path("models", "marts" if name in MARTS else "staging")
    folder.mkdir(parents=True, exist_ok=True)
    (folder / name).write_text(text)

for moment in LOADS:
    load(moment)
    subprocess.run([DBT, "run", "--quiet"], check=True)

if VARIANT != "late-orders":
    Path("finance").mkdir()
    lines = [f"2026-{month:02d},{true_revenue(month)}" for month in (9, 10, 11)]
    Path("finance/closed_months.csv").write_text("month,revenue_eur\n" + "\n".join(lines) + "\n")

for leftover in ("target", "logs"):
    shutil.rmtree(leftover)
Path(__file__).unlink()
