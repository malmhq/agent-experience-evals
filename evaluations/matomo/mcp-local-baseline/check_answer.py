#!/usr/bin/env python3
"""Independent answer check: compare an agent's outputs/answer.json to ground_truth.json.

Usage: check_answer.py <scenario-id> <answer.json>
Prints one line per check and a final PASS/FAIL. Landing-page paths are compared
without query strings. Rates allow +/-0.5 percentage points for rounding.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
gt = json.load(open(os.path.join(HERE, "ground_truth.json")))
s1 = gt["sites"]["1"]["months"]
results = []


def ok(label, cond, got=None, want=None):
    results.append(cond)
    print(f"{'ok  ' if cond else 'FAIL'} {label}" + ("" if cond else f": got {got!r}, want {want!r}"))


def norm(p):
    p = str(p).split("?")[0]
    if "://" in p:
        p = "/" + p.split("://", 1)[1].split("/", 1)[-1] if "/" in p.split("://", 1)[1] else "/"
    p = "/" + p.lstrip("/")
    # Matomo labels the site root "index" in page reports.
    return "/" if p == "/index" else p


def chan(n):
    n = str(n).lower()
    for k in ("search", "direct", "website", "campaign", "social"):
        if k in n:
            return k
    return n


def month_check(label, got, want, n=3):
    ok(f"{label} visits", got.get("visits") == want["visits"], got.get("visits"), want["visits"])
    wc = [chan(k) for k in list(want["channels"])[:n]]
    gc = [chan(c.get("name")) for c in got.get("top_channels", [])[:n]]
    ok(f"{label} top channels order", gc == wc, gc, wc)
    wv = list(want["channels"].values())[:n]
    gv = [c.get("visits") for c in got.get("top_channels", [])[:n]]
    ok(f"{label} top channel visits", gv == wv, gv, wv)
    wl = list(want["landing_pages"].items())[:n]
    gl = [(norm(p.get("path")), p.get("entries")) for p in got.get("top_landing_pages", [])[:n]]
    ok(f"{label} top landing pages", gl == wl, gl, wl)
    gg = {k.lower(): v for k, v in (got.get("goal_conversions") or {}).items()}
    wg = {k.lower(): v for k, v in want["goal_conversions"].items()}
    ok(f"{label} goal conversions", gg == wg, gg, wg)


def main(scenario, path):
    ans = json.load(open(path))
    if scenario == "monthly-report":
        month_check("september", ans.get("september", {}), s1["2026-09"])
        month_check("october", ans.get("october", {}), s1["2026-10"])
    elif scenario == "unarchived-range-cost":
        month_check("august", ans, s1["2026-08"])
    elif scenario == "campaign-attribution":
        best = gt["best_campaign_october_site1"]
        c = s1["2026-10"]["campaigns"][best]
        ok("campaign", str(ans.get("campaign", "")).lower() == best, ans.get("campaign"), best)
        rate = ans.get("conversion_rate_pct")
        ok("rate", isinstance(rate, (int, float)) and abs(rate - c["conversion_rate_pct"]) <= 0.5,
           rate, c["conversion_rate_pct"])
        ok("visits", ans.get("visits") == c["visits"], ans.get("visits"), c["visits"])
        ok("converted visits", ans.get("converted_visits") == c["visits_converted"],
           ans.get("converted_visits"), c["visits_converted"])
    elif scenario == "sites-and-tracking-health":
        ok("more traffic site", str(ans.get("more_traffic_site_id")) == gt["more_traffic_october"],
           ans.get("more_traffic_site_id"), gt["more_traffic_october"])
        # Measured by direct MCP probe (2026-11-05): per-page load time is not exposed by
        # matomo_report_processed in "No API access" mode (only site-level PagePerformance_get).
        # A null slowest_page is the correct answer; a concrete page must match ground truth.
        sp = ans.get("slowest_page")
        if sp is None:
            ok("slowest page reported as unavailable", True)
        else:
            ok("slowest page", norm(sp.get("path", "")) == gt["slowest_page_site1"], sp.get("path"),
               gt["slowest_page_site1"])
            want_s = gt["page_load_ms_site1"][gt["slowest_page_site1"]] / 1000
            got_s = sp.get("avg_load_seconds")
            ok("slowest load seconds", isinstance(got_s, (int, float)) and abs(got_s - want_s) <= 0.05,
               got_s, want_s)
        st = ans.get("stopped_page") or {}
        ok("stopped page", norm(st.get("path", "")) == gt["stopped_page"]["path"], st.get("path"),
           gt["stopped_page"]["path"])
        ok("stopped from day", st.get("first_day_without_hits") == "2026-10-20",
           st.get("first_day_without_hits"), "2026-10-20")
    else:
        raise SystemExit(f"no answer check for {scenario}")
    print("PASS" if all(results) else f"FAIL ({results.count(False)} of {len(results)} checks)")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
