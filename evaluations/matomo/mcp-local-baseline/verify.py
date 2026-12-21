#!/usr/bin/env python3
"""Check ground_truth.json against the Matomo Reporting API (superuser token).

Only queries the archived September/October 2026 periods so the August 2026
efficiency range stays unarchived. Writes ground_truth.verified.json with the
API-observed values and prints every mismatch.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from provision import api, load_env  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
su = load_env()["MATOMO_SUPERUSER_TOKEN"]
gt = json.load(open(os.path.join(HERE, "ground_truth.json")))
problems, observed = [], {}


def check(label, expected, actual):
    ok = expected == actual
    if not ok:
        problems.append(f"{label}: expected {expected!r}, API {actual!r}")
    return actual


def rows(method, site, month, **extra):
    return api(method, su, idSite=site, period="month", date=f"{month}-01", **extra)


for site in ("1", "2"):
    for month in ("2026-09", "2026-10"):
        exp = gt["sites"][site]["months"][month]
        key = f"site{site}/{month}"
        o = observed.setdefault(key, {})
        vs = rows("VisitsSummary.get", site, month)
        o["visits"] = check(f"{key} visits", exp["visits"], vs["nb_visits"])
        ch = {r["label"]: r["nb_visits"] for r in rows("Referrers.getReferrerType", site, month)}
        o["channels"] = check(f"{key} channels", exp["channels"], ch)
        ent = {r["label"]: r["entry_nb_visits"] for r in rows(
            "Actions.getEntryPageUrls", site, month, flat=1, filter_limit=-1)}
        # Matomo keeps mtm_source/mtm_medium in the landing URL label; compare by path.
        ent = {"/" + k.split("?")[0].lstrip("/"): v for k, v in ent.items()}
        o["landing_pages"] = check(f"{key} landing", exp["landing_pages"], ent)
        goals = {g["idgoal"]: g["name"] for g in api("Goals.getGoals", su, idSite=site)}
        conv = {}
        for gid, name in goals.items():
            n = rows("Goals.get", site, month, idGoal=gid)["nb_conversions"]
            if n:
                conv[name] = n
        o["goal_conversions"] = check(f"{key} goals", exp["goal_conversions"], conv)
        dev = {r["label"].lower(): r["nb_visits"] for r in rows("DevicesDetection.getType", site, month) if r["nb_visits"]}
        o["devices"] = check(f"{key} devices", exp["devices"], dev)
        if exp["campaigns"]:
            camp = {}
            for r in rows("Referrers.getCampaigns", site, month):
                camp[r["label"]] = {"visits": r["nb_visits"],
                                    "visits_converted": r.get("nb_visits_converted"),
                                    "conversion_rate_pct": round(100 * r.get("nb_visits_converted", 0) / r["nb_visits"], 2)}
            o["campaigns"] = check(f"{key} campaigns", exp["campaigns"], camp)

# page load time per page, site 1, October
pages = rows("Actions.getPageUrls", "1", "2026-10", flat=1, filter_limit=-1)
load = {("/" + r["label"].lstrip("/")): r.get("avg_page_load_time") for r in pages}
observed["site1/2026-10 avg_page_load_time_s"] = load
slowest = max((k for k in load if load[k] is not None), key=lambda k: load[k])
check("slowest page", gt["slowest_page_site1"], slowest)

# stopped page: daily hits around 20 Oct
days = api("Actions.getPageUrls", su, idSite=1, period="day", date="2026-10-17,2026-10-23",
           flat=1, filter_limit=-1)
gift = {d: sum(r["nb_hits"] for r in rs if r["label"].lstrip("/") == "gift-cards") for d, rs in days.items()}
observed["site1 gift-cards daily hits"] = gift
for d, n in gift.items():
    check(f"gift-cards hits {d}", 3 if d <= gt["stopped_page"]["last_hit_day"] else 0, n)

json.dump({"observed": observed, "problems": problems},
          open(os.path.join(HERE, "ground_truth.verified.json"), "w"), indent=2)
print("\n".join(problems) if problems else "ground truth matches the Reporting API")
