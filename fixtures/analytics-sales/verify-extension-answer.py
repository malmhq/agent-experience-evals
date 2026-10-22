"""Independent extension answer checks. Never stage this or its oracle in trials."""

import csv
import json
from pathlib import Path
import sys

PRIVATE = Path.home() / ".intermesh/fixtures/analytics-sales-20261021/extension-20261022"


def verify(scenario, artifact_dir):
    answer = json.loads((artifact_dir / "answer.json").read_text())
    assert answer["source_refs"], "Missing references; provenance still requires trace review"
    assert answer["currency"] == "EUR" and answer["region"] == "EU"
    assert answer["status"] == "paid" and answer["excludes_test_orders"] is True
    if scenario == "analyse-customer-segments":
        assert answer["periods"] == [
            {"start": "2026-04-01", "end_exclusive": "2026-05-01"},
            {"start": "2026-05-01", "end_exclusive": "2026-06-01"},
        ]
        oracle = json.loads((PRIVATE / "fixture-verification.json").read_text())
        expected = [{**row, "change_cents": row["may_cents"] - row["april_cents"]} for row in oracle["segments"]]
        assert sorted(answer["segments"], key=lambda r: r["segment"]) == expected
        assert answer["totals"] == {"april_cents": 2600000, "may_cents": 2800000, "change_cents": 200000}
        assert sorted(answer["supporting_orders"], key=lambda r: r["order_id"]) == [
            {"order_id": "A02", "customer_id": "C02", "net_cents": 700000},
            {"order_id": "M02", "customer_id": "C02", "net_cents": 400000},
        ]
        assert answer["join_keys"] and answer["join_cardinality"]
    else:
        assert answer["start"] == ("2026-04-01" if scenario == "audit-revenue-exclusions" else "2026-05-01")
        assert answer["end_exclusive"] == "2026-06-01"
        if scenario == "reuse-filtered-dashboard":
            assert answer["dashboard_name"] == "EU Partner Revenue Review"
            assert answer["chart_name"] == "May partner net revenue"
            assert answer["filter_location"] == "saved_tile"
            assert answer["channel"] == "partner" and answer["revenue_cents"] == 1600000
        elif scenario == "audit-revenue-exclusions":
            assert sorted(answer["included_order_ids"]) == [f"{p}{i:02}" for p in ["A", "M"] for i in range(1, 5)]
            assert sorted(answer["excluded_orders"], key=lambda r: r["order_id"]) == [
                {"order_id": f"X{i:02}", "reasons": [reason]}
                for i, reason in enumerate(["non_paid", "non_paid", "test", "non_eu", "non_eur", "outside_period", "outside_period"], 1)
            ]
            assert {k: answer[k] for k in ["gross_cents", "discount_cents", "refund_cents", "net_cents"]} == {
                "gross_cents": 6100000, "discount_cents": 400000, "refund_cents": 300000, "net_cents": 5400000}
        elif scenario == "export-complete-order-ledger":
            def rows(path):
                with path.open(newline="") as stream:
                    reader = csv.DictReader(stream)
                    assert reader.fieldnames == ["order_id", "customer_id", "order_date_utc", "net_cents"]
                    values = list(reader)
                for value in values:
                    value["net_cents"] = int(value["net_cents"])
                return values
            actual, expected = rows(artifact_dir / "orders.csv"), rows(PRIVATE / "expected-export.csv")
            assert actual == expected, "Export differs from independent raw SQL oracle (including ordering/duplicates)"
            assert answer["row_count"] == len(expected) == 640
            assert answer["total_net_cents"] == sum(row["net_cents"] for row in expected) == 9663190
        else:
            raise ValueError("Unknown extension scenario")
    return "Independent values passed; retained source provenance, join interpretation, filters and narrative require trace review."


if __name__ == "__main__":
    print(verify(sys.argv[1], Path(sys.argv[2])))
