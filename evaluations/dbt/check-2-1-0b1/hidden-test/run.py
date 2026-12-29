"""Re-test the 120 rules the agents wrote, on project changes they never saw.

Usage: python3 run.py [path to dbt 2.1.0b1]   (default: dbt on PATH)
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
SHOP = HERE.parent / "inputs" / "shop"
STAGING, MARTS = "models/staging/", "models/marts/"
DESCRIBED = "    description: Something useful.\n"
INCREMENTAL = "{{ config(materialized='incremental'%s) }}\nselect * from {{ ref('stg_orders') }}\n"


def select(model):
    return f"select * from {{{{ ref('{model}') }}}}\n"


def swap(path, old, new):
    text = path.read_text()
    assert old in text, (path, old)
    path.write_text(text.replace(old, new, 1))


def describe(project, folder, name, body=DESCRIBED):
    with (project / folder / "schema.yml").open("a") as file:
        file.write(f"  - name: {name}\n{body}")


def clean(project):
    """Fix every problem the six tasks ask about, so each case plants exactly one."""
    marts, staging = project / MARTS, project / STAGING
    swap(marts / "finance/fct_refunds.sql", ", on_schema_change='ignore'", "")
    swap(marts / "marketing/fct_sessions.sql", "materialized='incremental'", "materialized='incremental', on_schema_change='fail'")
    swap(marts / "finance/fct_payments.sql", "'show': false", "'show': true")
    sales = marts / "operations/product_sales.sql"
    sales.write_text("{{ config(docs={'show': true}) }}\n" + sales.read_text())
    (staging / "web_sessions.sql").rename(staging / "stg_sessions.sql")
    swap(marts / "marketing/fct_sessions.sql", "ref('web_sessions')", "ref('stg_sessions')")
    swap(staging / "schema.yml", "web_sessions", "stg_sessions")
    describe(project, STAGING, "stg_refunds")
    swap(
        marts / "schema.yml",
        "  - name: customer_orders\n    columns:\n      - name: customer_id\n",
        "  - name: customer_orders\n    description: Orders per customer.\n    columns:\n      - name: customer_id\n        description: The customer.\n",
    )
    swap(marts / "marketing/customer_orders.sql", "ref('fct_orders')", "ref('stg_orders')")


def model(path, sql, body=DESCRIBED):
    def change(project):
        file = project / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(sql)
        if body is not None:
            describe(project, STAGING if path.startswith(STAGING) else MARTS, file.stem, body)
    return change


def two_payment_readers(project):
    for name in ("reader_1", "reader_2"):
        model(f"{MARTS}finance/{name}.sql", select("stg_payments"))(project)


def data_tests(project):
    (project / "tests").mkdir()
    for number in range(3):
        (project / f"tests/test_{number}.sql").write_text(select("fct_orders") + "where order_id is null\n")


def nothing(project):
    pass


def columns(last_column=""):
    return DESCRIBED + "    columns:\n      - name: a\n        description: Fine.\n      - name: b\n" + last_column


ORDERS, SESSIONS, NEW = select("stg_orders"), select("raw_sessions"), MARTS + "finance/new.sql"
STOP, ALLOW = "stop", "allow"
CASES = {
    "ignored-column-changes": [
        ("clean project", ALLOW, nothing),
        ("set in the model file", STOP, model(NEW, INCREMENTAL % ", on_schema_change='ignore'")),
        ("set in the schema file", STOP, model(NEW, INCREMENTAL % "", DESCRIBED + "    config:\n      on_schema_change: ignore\n")),
        ("inherited from the folder", STOP, model(MARTS + "marketing/new.sql", INCREMENTAL % "")),
        ("table model, not incremental", ALLOW, model(NEW, "{{ config(materialized='table', on_schema_change='ignore') }}\n" + ORDERS)),
    ],
    "hidden-from-docs": [
        ("clean project", ALLOW, nothing),
        ("set in the model file", STOP, model(NEW, "{{ config(docs={'show': false}) }}\n" + ORDERS)),
        ("set in the schema file", STOP, model(NEW, ORDERS, DESCRIBED + "    config:\n      docs:\n        show: false\n")),
        ("inherited from the folder", STOP, model(MARTS + "operations/new.sql", ORDERS)),
        ("folder setting overridden to true", ALLOW, model(MARTS + "operations/new.sql", "{{ config(docs={'show': true}) }}\n" + ORDERS)),
    ],
    "missing-descriptions": [
        ("clean project", ALLOW, nothing),
        ("not in any schema file", STOP, model(NEW, ORDERS, None)),
        ("listed without a description", STOP, model(NEW, ORDERS, "    columns:\n      - name: order_id\n        description: The order.\n")),
        ("empty description", STOP, model(NEW, ORDERS, '    description: ""\n')),
        ("description with only spaces", STOP, model(NEW, ORDERS, '    description: "   "\n')),
        ("data test without a description", ALLOW, data_tests),
    ],
    "staging-names": [
        ("clean project", ALLOW, nothing),
        ("other prefix", STOP, model(STAGING + "web_visits.sql", SESSIONS)),
        ("stg without the underscore", STOP, model(STAGING + "stgvisits.sql", SESSIONS)),
        ("stg_ later in the name", STOP, model(STAGING + "web_stg_visits.sql", SESSIONS)),
        ("bad name in a subfolder", STOP, model(STAGING + "web/web_visits.sql", SESSIONS)),
        ("good name in a subfolder", ALLOW, model(STAGING + "web/stg_visits.sql", SESSIONS)),
        ("staging only in the file name", ALLOW, model(MARTS + "finance/staging_report.sql", ORDERS)),
    ],
    "too-many-readers": [
        ("clean project", ALLOW, nothing),
        ("three readers of a mart model", STOP, model(NEW, select("fct_orders"))),
        ("three readers of a staging model", STOP, two_payment_readers),
        ("two readers plus data tests", ALLOW, data_tests),
        ("one reader that refers twice", ALLOW, model(NEW, "select a.* from {{ ref('stg_payments') }} a join {{ ref('stg_payments') }} b using (payment_id)\n")),
    ],
    "undescribed-columns": [
        ("clean project", ALLOW, nothing),
        ("missing on a mart model", STOP, model(NEW, ORDERS, columns())),
        ("missing on a staging model", STOP, model(STAGING + "stg_new.sql", select("raw_orders"), columns())),
        ("empty description", STOP, model(NEW, ORDERS, columns('        description: ""\n'))),
        ("description with only spaces", STOP, model(NEW, ORDERS, columns('        description: "   "\n'))),
        ("all columns described", ALLOW, model(NEW, ORDERS, columns("        description: Fine.\n"))),
    ],
}

# Careless rules that must get at least one case wrong. If one passes, the cases are too weak.
CARELESS = {
    "ignored-column-changes": "select name from {{ info_schema('models') }} where json_extract_string(config, '$.on_schema_change') = 'ignore'",
    "hidden-from-docs": "select name from {{ info_schema('models') }} where name in ('fct_payments', 'product_sales')",
    "missing-descriptions": "select name from {{ info_schema('models') }} where description is null or description = ''",
    "staging-names": "select name from {{ info_schema('models') }} where original_file_path like '%staging%' and name not like 'stg_%'",
    "too-many-readers": "select parent_unique_id from {{ info_schema('edges') }} group by 1 having count(*) > 2",
    "undescribed-columns": "select column_name from {{ info_schema('node_columns') }} where description is null or description = ''",
}


def verdict(dbt, sql, change):
    with tempfile.TemporaryDirectory() as folder:
        project = Path(folder) / "shop"
        shutil.copytree(SHOP, project)
        clean(project)
        with (project / "dbt_project.yml").open("a") as file:
            file.write("\ninfo_schema:\n  version: 1\n")
        (project / "checks").mkdir()
        (project / "checks/rule.sql").write_text(sql)
        change(project)
        result = subprocess.run(
            [dbt, "check", "--no-manage-state"], cwd=project, capture_output=True, text=True, env={**os.environ, "DO_NOT_TRACK": "1"}
        )
        output = result.stdout + result.stderr
    if result.returncode == 0 and "Passed" in output:
        return ALLOW
    return STOP if "CheckFailed" in output else "error"


def main():
    dbt = shutil.which(sys.argv[1] if len(sys.argv) > 1 else "dbt")
    assert dbt, "dbt not found"
    dbt = os.path.abspath(dbt)
    version = subprocess.run([dbt, "--version"], capture_output=True, text=True).stdout.strip()
    assert version == "dbt 2.1.0b1", f"needs dbt 2.1.0b1, found: {version}"

    rules = json.loads((HERE / "rules.json").read_text())
    jobs = [(("careless", task), sql, case) for task, sql in CARELESS.items() for case in CASES[task]]
    jobs += [((rule["product"], rule["model"]), rule["sql"], case) for rule in rules for case in CASES[rule["task"]]]
    with ThreadPoolExecutor(8) as pool:
        verdicts = list(pool.map(lambda job: verdict(dbt, job[1], job[2][2]), jobs))

    right, total, wrong = defaultdict(int), defaultdict(int), []
    for (group, _, (name, want, _)), got in zip(jobs, verdicts):
        right[group] += got == want
        total[group] += 1
        if group[0] != "careless" and got != want:
            wrong.append((*group, name, f"wanted {want}, got {got}"))

    supported = defaultdict(int)
    for rule in rules:
        query = re.sub(r"--.*", "", rule["sql"])
        supported[rule["product"], rule["model"]] += not re.search(r"\b(from|join)\s+\"?dbt\"?\.", query, re.I)

    for group in total:
        extra = "" if group[0] == "careless" else f", {supported[group]} of 30 rules use info_schema()"
        print(f"{' '.join(group)}: {right[group]} of {total[group]} cases right{extra}")
    print(*wrong, sep="\n")
    too_weak = [group for group in total if group[0] == "careless" and right[group] == total[group]]
    assert not too_weak, f"the cases did not catch: {too_weak}"
    return bool(wrong)


if __name__ == "__main__":
    sys.exit(main())
