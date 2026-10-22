"""Seed matched extension metadata/content; never runs evaluations or exposes secrets."""

import json
import os
from pathlib import Path
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[2]
PRIVATE = Path.home() / ".intermesh/fixtures/analytics-sales-20261021"
STATE = PRIVATE / "extension-20261022/content.json"
state = json.loads(STATE.read_text()) if STATE.exists() else {}


def save():
    fd = os.open(STATE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as stream:
        json.dump(state, stream, indent=2)


def request(base, headers, method, path, body=None):
    req = Request(base + path, headers={"Content-Type": "application/json", **headers},
                  method=method, data=json.dumps(body).encode() if body is not None else None)
    try:
        with urlopen(req, timeout=120) as response:
            value = response.read()
            return json.loads(value) if value else None
    except HTTPError as error:
        # Retain diagnostic privately, never print authenticated response bodies.
        diagnostic = PRIVATE / "extension-20261022/last-api-error.txt"
        diagnostic.write_bytes(error.read())
        diagnostic.chmod(0o600)
        raise RuntimeError(f"{method} {path}: HTTP {error.code}; diagnostic saved privately") from None


def metabase():
    env = dict(line.split("=", 1) for line in
               (ROOT / ".intermesh/evaluations/metabase-2026-10-21T145541Z/.env").read_text().splitlines()
               if "=" in line)
    def api(method, path, body=None):
        return request("http://127.0.0.1:13039", {"X-Metabase-Session": env["METABASE_SESSION"]}, method, path, body)

    assert api("GET", "/api/user/current")["is_superuser"]
    api("POST", "/api/database/2/sync_schema", {})
    for _ in range(30):
        tables = {t["name"]: t for t in api("GET", "/api/database/2/metadata")["tables"]
                  if t["schema"] == "analytics"}
        if {"customers", "customer_orders", "export_orders"} <= tables.keys() and all(
            len(tables[n]["fields"]) >= count
            for n, count in [("customers", 2), ("customer_orders", 14), ("export_orders", 14)]
        ):
            break
        time.sleep(2)
    assert {"customers", "customer_orders", "export_orders"} <= tables.keys()
    fields = {name: {f["name"]: f["id"] for f in table["fields"]} for name, table in tables.items()}
    for name, label, description in [
        ("customers", "Customers", "Synthetic customer dimension. customer_id is unique; segment is a customer attribute."),
        ("customer_orders", "Customer orders", "One row per order. Join customer_id to Customers.customer_id many-to-one for segment. Customer Net revenue EUR is gross minus discounts and refunds, paid non-test EUR orders, original UTC order date. Region is a query filter; no tax/shipping or FX."),
        ("export_orders", "Export orders", "Synthetic export ledger. One row per order. Export Net revenue EUR sums paid non-test EUR orders. Region/date are query filters; net_cents is integer cents. Original UTC order date, no tax/shipping or FX."),
    ]:
        api("PUT", f"/api/table/{tables[name]['id']}", {"display_name": label, "description": description})
    api("PUT", f"/api/field/{fields['customers']['customer_id']}", {"semantic_type": "type/PK"})
    api("PUT", f"/api/field/{fields['customer_orders']['customer_id']}", {
        "semantic_type": "type/FK", "fk_target_field_id": fields["customers"]["customer_id"],
        "description": "Many orders to one unique Customers.customer_id; use Customers.segment for customer segments.",
    })
    for name in ["customer_orders", "export_orders"]:
        api("PUT", f"/api/field/{fields[name]['order_date_utc']}", {"description": "Original UTC order date; use half-open calendar-month boundaries."})
        api("PUT", f"/api/field/{fields[name]['net_amount']}", {"description": "Gross minus discounts and refunds, major units of row currency. Revenue metrics include only paid, non-test EUR rows."})
    api("PUT", f"/api/field/{fields['export_orders']['net_cents']}", {"description": "Integer cents in row currency; gross_cents minus discount_cents minus refund_cents."})
    cards = api("GET", "/api/card")

    def card(name, table, metric=False, extra=None):
        found = next((c for c in cards if c["name"] == name and c.get("collection_id") == 5), None)
        if found:
            return found
        f = fields[table]
        filters = [["=", ["field", f[k], None], v] for k, v in [("status", "paid"), ("is_test", False), ("currency", "EUR")]]
        filters += extra or []
        result = api("POST", "/api/card", {
            "name": name, "type": "metric" if metric else "question", "collection_id": 5,
            "description": "Gross minus discounts and refunds, paid non-test EUR orders, original UTC date; no tax/shipping or FX. Region/date/channel filters are explicit in the query.",
            "display": "scalar", "visualization_settings": {},
            "dataset_query": {"database": 2, "type": "query", "query": {
                "source-table": tables[table]["id"], "aggregation": [["sum", ["field", f["net_amount"], None]]],
                "filter": ["and", *filters],
            }},
        })
        cards.append(result)
        return result

    metrics = {n: card(n, table, True)["id"] for n, table in
               [("Customer Net revenue EUR", "customer_orders"), ("Export Net revenue EUR", "export_orders")]}
    f = fields["fct_orders"]
    chart = card("May partner net revenue", "fct_orders", extra=[
        ["=", ["field", f["region"], None], "EU"], ["=", ["field", f["channel"], None], "partner"],
        [">=", ["field", f["order_date_utc"], None], "2026-05-01"],
        ["<", ["field", f["order_date_utc"], None], "2026-06-01"],
    ])
    dashboards = api("GET", "/api/dashboard")
    dashboard = next((d for d in dashboards if d["name"] == "EU Partner Revenue Review" and d.get("collection_id") == 5), None)
    if dashboard is None:
        dashboard = api("POST", "/api/dashboard", {"name": "EU Partner Revenue Review", "collection_id": 5,
                        "description": "Read-only review. The saved tile defines its effective filters; no dashboard-level filters."})
    full = api("GET", f"/api/dashboard/{dashboard['id']}")
    if not any(c.get("card_id") == chart["id"] for c in full["dashcards"]):
        api("PUT", f"/api/dashboard/{dashboard['id']}/cards", {"cards": [
            {"id": -1, "card_id": chart["id"], "row": 0, "col": 0, "size_x": 12, "size_y": 6, "parameter_mappings": []}
        ]})
    data = api("POST", f"/api/card/{chart['id']}/query", {})
    assert float(data["data"]["rows"][0][0]) == 16000
    state["metabase"] = {"tables": {n: t["id"] for n, t in tables.items()}, "fields": fields,
                         "metrics": metrics, "dashboard_id": dashboard["id"], "chart_id": chart["id"], "verified_tile_eur": 16000}
    save()
    print("Metabase extension metadata and saved tile verified")


def lightdash():
    env = dict(line.split("=", 1) for line in (PRIVATE / "lightdash-preparation.env").read_text().splitlines() if "=" in line)
    base = env["LIGHTDASH_URL"].rstrip("/")
    project = env["LIGHTDASH_PROJECT"]
    def api(method, path, body=None):
        return request(base, {"Authorization": "ApiKey " + env["LIGHTDASH_API_KEY"]}, method, path, body)["results"]

    spaces = api("GET", f"/api/v1/projects/{project}/spaces")
    space = next(s for s in spaces if s["name"] == "Shared") if any(s["name"] == "Shared" for s in spaces) else spaces[0]
    # Reuse only the dashboard this script previously created.
    if state.get("lightdash"):
        dashboard = api("GET", f"/api/v1/dashboards/{state['lightdash']['dashboard_uuid']}")
    else:
        def rule(field, op, value):
            return {"id": str(uuid4()), "target": {"fieldId": "fct_orders_" + field}, "operator": op, "values": [value]}
        filters = [rule(k, "equals", v) for k, v in [("status", "paid"), ("is_test", False), ("currency", "EUR"), ("region", "EU"), ("channel", "partner")]]
        filters += [rule("order_date_utc_day", "greaterThanOrEqual", "2026-05-01"), rule("order_date_utc_day", "lessThan", "2026-06-01")]
        chart = {"name": "May partner net revenue", "description": "EU partner revenue, May 2026, paid non-test EUR; UTC half-open dates. Effective filters are in the saved chart, no dashboard-level filters.",
                 "tableName": "fct_orders", "spaceUuid": space["uuid"],
                 "metricQuery": {"exploreName": "fct_orders", "dimensions": [], "metrics": ["fct_orders_net_revenue_eur"],
                                 "sorts": [], "limit": 100, "timezone": "UTC", "tableCalculations": [], "additionalMetrics": [],
                                 "filters": {"dimensions": {"id": str(uuid4()), "and": filters}}},
                 "chartConfig": {"type": "table", "config": {}}, "tableConfig": {"columnOrder": ["fct_orders_net_revenue_eur"]}}
        dashboard = api("POST", f"/api/v1/projects/{project}/dashboards/with-charts", {
            "name": "EU Partner Revenue Review", "description": "Read-only review. The saved tile defines effective filters; no dashboard-level filters.",
            "spaceUuid": space["uuid"], "charts": [chart]})
    state["lightdash"] = {"dashboard_uuid": dashboard["uuid"], "space_uuid": space["uuid"],
                          "chart_uuid": next(t["properties"]["savedChartUuid"] for t in dashboard["tiles"] if t["type"] == "saved_chart")}
    save()
    print("Lightdash extension dashboard and saved chart created; query verification follows")


if __name__ == "__main__":
    import sys
    {"metabase": metabase, "lightdash": lightdash}[sys.argv[1]]()
