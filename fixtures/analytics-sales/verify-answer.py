"""Check retained answer values; product trace provenance still needs review."""

import json
from pathlib import Path
import sys


def verify(scenario, answer):
    assert answer["source_refs"], "Missing product source references; inspect them in the trace"
    if scenario == "discover-revenue-metric":
        assert answer["metric_name"] == "Net revenue EUR"
        assert answer["currency"] == "EUR"
        assert answer["included_status"] == "paid"
        assert answer["excludes_test_orders"] is True
        assert {"channel", "order_id"} <= set(answer["breakdown_fields"])
        assert answer["formula"] and answer["date_basis"]
        return "Numeric/structural checks passed; manually verify formula, date basis and retrieved metadata."
    assert answer["currency"] == "EUR" and answer["region"] == "EU"
    assert answer["status"] == "paid" and answer["excludes_test_orders"] is True
    if scenario == "compare-revenue-periods":
        assert answer["periods"] == [
            {"start": "2026-04-01", "end_exclusive": "2026-05-01", "revenue_cents": 2600000},
            {"start": "2026-05-01", "end_exclusive": "2026-06-01", "revenue_cents": 2800000},
        ]
        assert answer["change_cents"] == 200000
        assert isinstance(answer["change_percent"], (float, int))
        assert abs(answer["change_percent"] - 100 * 200000 / 2600000) <= 0.01
    elif scenario == "explain-revenue-change":
        assert sorted(answer["channels"], key=lambda row: row["channel"]) == [
            {"channel": "partner", "april_cents": 1000000, "may_cents": 1600000, "change_cents": 600000},
            {"channel": "selfserve", "april_cents": 1600000, "may_cents": 1200000, "change_cents": -400000},
        ]
        assert sorted(answer["customers"], key=lambda row: row["customer_id"]) == [
            {"customer_id": customer, "april_cents": april, "may_cents": may, "change_cents": may-april}
            for customer, april, may in [("C01",900000,800000),("C02",700000,400000),
                                          ("C03",500000,900000),("C04",500000,700000)]
        ]
        assert sorted(answer["orders"], key=lambda row: row["order_id"]) == [
            {"order_id": order, "net_cents": net}
            for order, net in [("A01",900000),("A02",700000),("A03",500000),("A04",500000),
                               ("M01",800000),("M02",400000),("M03",900000),("M04",700000)]
        ]
    else:
        raise ValueError("Unknown scenario")
    return "Answer values passed. Verify returned-record provenance, filters, dates and narrative in the trace."


if __name__ == "__main__":
    print(verify(sys.argv[1], json.loads(Path(sys.argv[2]).read_text())))
