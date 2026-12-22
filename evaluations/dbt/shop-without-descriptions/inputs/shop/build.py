"""Fills shop.duckdb with the shop's data and runs dbt once."""

import random
import shutil
import subprocess
import sys
from datetime import datetime, timedelta
from pathlib import Path

import duckdb

random.seed(20261223)
START, END = datetime(2026, 7, 1), datetime(2026, 12, 15)
CHECKOUT_UPGRADE = datetime(2026, 11, 3)
NORMAL, REPLACEMENT, TEST = 1, 2, 3


def moment(start: datetime, end: datetime) -> datetime:
    return start + timedelta(seconds=random.randrange(int((end - start).total_seconds())))


names = ["anna", "ben", "carla", "deniz", "elsa", "farid", "greta", "hugo", "ines", "jonas", "kaisa", "liam"]
customers, orders, payments, refunds = [], [], [], []

for number in range(1, 1601):
    email = f"{random.choice(names)}{number}@{random.choice(['mail', 'post', 'inbox'])}.example"
    customers.append([number, email, moment(START, END), None])
for number in range(1601, 1613):
    customers.append([number, f"qa{number - 1600}@shop.example", START, None])


def order(customer: int, kind: int, status: str, total: int, at: datetime) -> None:
    orders.append((len(orders) + 1, customer, kind, status, total / 100, at))
    if kind != REPLACEMENT:
        payments.append((len(payments) + 1, len(orders), random.choice(["card", "card", "paypal"]), total / 100))


# After the upgrade, 180 earlier customers signed up again and got a second account.
second_account = {}
for old in random.sample([row for row in customers[:1600] if row[2] < datetime(2026, 9, 1)], 180):
    created = moment(CHECKOUT_UPGRADE, datetime(2026, 11, 29))
    customers.append([len(customers) + 1, old[1], created, old[0]])
    second_account[old[0]] = customers[-1]

for customer, _, signed_up, parent in customers[:1600] + customers[1612:]:
    first = signed_up + timedelta(minutes=random.randint(2, 90))
    until = second_account[customer][2] if customer in second_account else END
    for at in [first] + [moment(first, max(until, first + timedelta(hours=1))) for _ in range(random.randint(0, 5))]:
        status = random.choices(["shipped", "cancelled"], [94, 6])[0] if at != first else "shipped"
        total = random.randint(1500, 24000)
        order(customer, NORMAL, status, total, at)
        if status == "shipped" and random.random() < 0.07:
            order(customer, REPLACEMENT, "shipped", total, at + timedelta(days=random.randint(3, 9)))
        elif status == "shipped" and random.random() < 0.08:
            refunds.append((len(refunds) + 1, len(orders), total, at + timedelta(days=random.randint(2, 14))))
for _ in range(520):
    order(random.randint(1601, 1612), TEST, "shipped", random.randint(1500, 24000), moment(START, END))

TABLES = {
    "customers": ("customer_id int, email text, signed_up_at timestamp, parent_id int", customers),
    "orders": ("order_id int, customer_id int, type int, status text, total decimal(12,2), ordered_at timestamp", orders),
    "payments": ("payment_id int, order_id int, method text, amount decimal(12,2)", payments),
    "refunds": ("refund_id int, order_id int, amount int, refunded_at timestamp", refunds),
}
with duckdb.connect("shop.duckdb") as db:
    db.execute("create schema raw")
    for name, (columns, rows) in TABLES.items():
        db.execute(f"create table raw.{name} ({columns})")
        values = ",".join("(" + ",".join("null" if v is None else f"'{v}'" for v in row) + ")" for row in rows)
        db.execute(f"insert into raw.{name} values {values}")

subprocess.run([Path(sys.executable).with_name("dbt"), "run", "--quiet"], check=True)
for leftover in ("target", "logs"):
    shutil.rmtree(leftover, ignore_errors=True)
Path(__file__).unlink()
