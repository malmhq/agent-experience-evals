#!/usr/bin/env python3
"""Provision the disposable local Matomo for the McpServer evaluation.

Steps (each idempotent where Matomo allows):
  users    create superuser setup token, mcp_view / mcp_write users and tokens,
           sites, goals, McpServer system settings. Secrets go to .env only.
  seed     send backdated visits through the bulk Tracking API and write
           ground_truth.json (expected answers derived from the visit plan).

Secrets are read from / appended to .env beside this file and never printed.
"""
import json
import os
import secrets
import sys
import urllib.parse
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
ENV = os.path.join(HERE, ".env")
BASE = os.environ.get("MATOMO_BASE", "http://localhost:18080")


def load_env():
    out = {}
    if os.path.exists(ENV):
        for line in open(ENV):
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                out[k] = v
    return out


def save_env(key, value):
    env = load_env()
    if key in env:
        return
    fd = os.open(ENV, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    with os.fdopen(fd, "a") as f:
        f.write(f"{key}={value}\n")


def api(method, token=None, **params):
    data = {"module": "API", "method": method, "format": "json", **params}
    if token:
        data["token_auth"] = token
    body = urllib.parse.urlencode(data, doseq=True).encode()
    try:
        with urllib.request.urlopen(f"{BASE}/index.php", body, timeout=600) as r:
            text = r.read().decode()
    except urllib.error.HTTPError as e:
        text = e.read().decode()
    try:
        res = json.loads(text)
    except json.JSONDecodeError:
        raise SystemExit(f"{method}: non-JSON response: {text[:300]}")
    if isinstance(res, dict) and res.get("result") == "error":
        raise RuntimeError(f"{method}: {res.get('message')}")
    return res


# ---------------------------------------------------------------- users/sites

SITES = {
    1: {"name": "Northwind Outdoor Shop", "url": "https://shop.northwind.test"},
    2: {"name": "Northwind Trail Journal", "url": "https://blog.northwind.test"},
}
GOALS = {
    1: [("Newsletter signup", 0), ("Purchase", 80)],
    2: [("Newsletter signup", 0)],
}
SITE_START = "2026-07-01"


def provision_users():
    env = load_env()
    su_pw = env["MATOMO_SUPERUSER_PASSWORD"]
    if "MATOMO_SUPERUSER_TOKEN" not in env:
        tok = api("UsersManager.createAppSpecificTokenAuth", userLogin="superuser",
                  passwordConfirmation=su_pw, description="setup-only")["value"]
        save_env("MATOMO_SUPERUSER_TOKEN", tok)
    env = load_env()
    su = env["MATOMO_SUPERUSER_TOKEN"]

    existing = {int(s["idsite"]): s for s in api("SitesManager.getAllSites", su)}
    for idsite, s in SITES.items():
        if idsite in existing:
            api("SitesManager.updateSite", su, idSite=idsite, siteName=s["name"],
                urls=[s["url"]], startDate=SITE_START, timezone="UTC")
        else:
            got = api("SitesManager.addSite", su, siteName=s["name"], urls=[s["url"]],
                      startDate=SITE_START, timezone="UTC")
            assert int(got["value"]) == idsite, got

    for idsite, goals in GOALS.items():
        have = {g["name"] for g in api("Goals.getGoals", su, idSite=idsite)}
        for name, revenue in goals:
            if name not in have:
                api("Goals.addGoal", su, idSite=idsite, name=name,
                    matchAttribute="manually", pattern="manual", patternType="contains",
                    revenue=revenue, allowMultipleConversionsPerVisit=0)

    users = {u["login"] for u in api("UsersManager.getUsers", su)}
    for login, access in (("mcp_view", "view"), ("mcp_write", "write")):
        pw_key = f"{login.upper()}_PASSWORD"
        save_env(pw_key, secrets.token_hex(16))
        env = load_env()
        if login not in users:
            api("UsersManager.addUser", su, userLogin=login, password=env[pw_key],
                email=f"{login}@example.test", passwordConfirmation=su_pw)
        api("UsersManager.setUserAccess", su, userLogin=login, access=access,
            idSites="1,2", passwordConfirmation=su_pw)
        tok_key = f"MATOMO_{login.upper()}_TOKEN"
        if tok_key not in env:
            tok = api("UsersManager.createAppSpecificTokenAuth", userLogin=login,
                      passwordConfirmation=env[pw_key], description="mcp-eval")["value"]
            save_env(tok_key, tok)

    scope = os.environ.get("RAW_API_SCOPE", "none")
    values = [("enable_mcp", "1"), ("raw_api_access_scope", scope)]
    for cat in ("read", "create", "update", "delete"):
        flag = "1" if cat in os.environ.get("RAW_API_PARTIAL", "").split(",") else "0"
        values.append((f"raw_api_access_{cat}", flag))
    form = {}
    for i, (name, value) in enumerate(values):
        form[f"settingValues[McpServer][{i}][name]"] = name
        form[f"settingValues[McpServer][{i}][value]"] = value
    api("CorePluginsAdmin.setSystemSettings", su, passwordConfirmation=su_pw, **form)
    print("users, sites, goals and McpServer settings provisioned")


# ---------------------------------------------------------------------- seed

DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36"
MOBILE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1"

# total page load time in ms per path (deterministic, one slow page on site 1)
LOAD_MS = {
    "/": 700, "/tents": 900, "/boots": 1100, "/sale/autumn": 800,
    "/sale/school": 800, "/trail-launch": 950, "/gift-cards": 650,
    "/size-guide": 5200, "/guides/layering": 750, "/about": 600,
}
TITLES = {
    "/": "Home", "/tents": "Tents", "/boots": "Hiking boots",
    "/sale/autumn": "Autumn sale", "/sale/school": "Back to school sale",
    "/trail-launch": "Trail runner launch", "/gift-cards": "Gift cards",
    "/size-guide": "Size guide", "/guides/layering": "Layering guide",
    "/about": "About",
}
REFERRERS = {
    "search": "https://www.google.com/search?q=northwind+outdoor",
    "website": "https://outdoorforum.test/threads/best-boots",
    "direct": None,
}

# Visit plan: (site, month, count, channel, landing, campaign, newsletter, purchases)
# newsletter / purchases = number of those visits that convert that goal.
PLAN = [
    # site 1, September 2026
    (1, "2026-09", 260, "search", "/tents", None, 20, 0),
    (1, "2026-09", 140, "search", "/boots", None, 0, 14),
    (1, "2026-09", 300, "direct", "/", None, 26, 18),
    (1, "2026-09", 100, "website", "/size-guide", None, 0, 0),
    (1, "2026-09", 80, "campaign", "/sale/school", "back_to_school", 0, 8),
    # site 1, October 2026
    (1, "2026-10", 300, "search", "/tents", None, 30, 0),
    (1, "2026-10", 200, "search", "/boots", None, 0, 20),
    (1, "2026-10", 360, "direct", "/", None, 36, 24),
    (1, "2026-10", 120, "website", "/size-guide", None, 0, 0),
    (1, "2026-10", 160, "campaign", "/sale/autumn", "autumn_sale", 0, 48),
    (1, "2026-10", 80, "campaign", "/trail-launch", "trail_launch", 0, 12),
    # site 2, September / October 2026
    (2, "2026-09", 350, "search", "/guides/layering", None, 14, 0),
    (2, "2026-09", 300, "direct", "/", None, 16, 0),
    (2, "2026-10", 400, "search", "/guides/layering", None, 19, 0),
    (2, "2026-10", 380, "direct", "/", None, 20, 0),
    # site 1, August 2026: left unarchived for the efficiency scenario
    (1, "2026-08", 300, "search", "/tents", None, 15, 0),
    (1, "2026-08", 300, "direct", "/", None, 12, 15),
]
# /gift-cards on site 1: 3 direct visits per day from 2026-08-01, stopping
# after 2026-10-19 (no hits from 2026-10-20 onward).
GIFT_DAILY = 3
GIFT_FIRST, GIFT_LAST = date(2026, 8, 1), date(2026, 10, 19)
MOBILE_SHARE = {"2026-08": 3, "2026-09": 3, "2026-10": 4}  # tenths


def days_in(month):
    y, m = map(int, month.split("-"))
    nxt = date(y + (m == 12), m % 12 + 1, 1)
    return (nxt - date(y, m, 1)).days


def perf_params(path):
    total = LOAD_MS[path]
    net, srv, tfr, onl = 40, 160, 60, 40
    dom = total - (net + srv + tfr + onl)
    return {"pf_net": net, "pf_srv": srv, "pf_tfr": tfr,
            "pf_dm1": dom * 2 // 3, "pf_dm2": dom - dom * 2 // 3, "pf_onl": onl}


def build_visits():
    visits = []
    for site, month, count, channel, landing, campaign, news, purch in PLAN:
        y, m = map(int, month.split("-"))
        nd = days_in(month)
        for i in range(count):
            day = date(y, m, 1) + timedelta(days=i % nd)
            if site == 1 and landing == "/" and day >= date(2026, 10, 20):
                pass
            visits.append({
                "site": site, "day": day, "slot": i // nd, "channel": channel,
                "landing": landing, "campaign": campaign,
                "goals": ([1] if i < news else []) + ([2] if i >= count - purch else []),
                "mobile": (i % 10) < MOBILE_SHARE[month],
            })
    d = GIFT_FIRST
    while d <= GIFT_LAST:
        for k in range(GIFT_DAILY):
            visits.append({"site": 1, "day": d, "slot": 20 + k, "channel": "direct",
                           "landing": "/gift-cards", "campaign": None, "goals": [],
                           "mobile": False})
        d += timedelta(days=1)
    return visits


def to_requests(visits, token):
    reqs = []
    for n, v in enumerate(visits):
        vid = f"{n + 1:016x}"
        ts = datetime(v["day"].year, v["day"].month, v["day"].day, 7, 0) + timedelta(
            minutes=(v["slot"] * 37) % (14 * 60), seconds=n % 60)
        url = SITES[v["site"]]["url"] + v["landing"]
        if v["campaign"]:
            url += "?" + urllib.parse.urlencode(
                {"mtm_campaign": v["campaign"], "mtm_source": "newsletter", "mtm_medium": "email"})
        base = {"idsite": v["site"], "rec": 1, "_id": vid, "cid": vid,
                "ua": MOBILE_UA if v["mobile"] else DESKTOP_UA,
                "cip": f"10.{(n >> 16) & 255}.{(n >> 8) & 255}.{n & 255}",
                "res": "390x844" if v["mobile"] else "1920x1080"}
        pv = {**base, "url": url, "action_name": TITLES[v["landing"]], "new_visit": 1,
              "cdt": ts.strftime("%Y-%m-%d %H:%M:%S"), **perf_params(v["landing"])}
        ref = REFERRERS.get(v["channel"])
        if ref:
            pv["urlref"] = ref
        reqs.append("?" + urllib.parse.urlencode(pv))
        for j, g in enumerate(v["goals"]):
            gr = {**base, "url": url, "idgoal": g,
                  "cdt": (ts + timedelta(seconds=60 * (j + 1))).strftime("%Y-%m-%d %H:%M:%S")}
            if g == 2 and v["site"] == 1:
                gr["revenue"] = 80
            reqs.append("?" + urllib.parse.urlencode(gr))
    return reqs


def ground_truth(visits):
    def agg(site, month):
        vs = [v for v in visits if v["site"] == site and v["day"].strftime("%Y-%m") == month]
        out = {"visits": len(vs), "channels": {}, "landing_pages": {}, "campaigns": {},
               "goal_conversions": {}, "devices": {"desktop": 0, "smartphone": 0}}
        names = {i + 1: g[0] for i, g in enumerate(GOALS[site])}
        for v in vs:
            ch = {"search": "Search Engines", "direct": "Direct Entry",
                  "website": "Websites", "campaign": "Campaigns"}[v["channel"]]
            out["channels"][ch] = out["channels"].get(ch, 0) + 1
            out["landing_pages"][v["landing"]] = out["landing_pages"].get(v["landing"], 0) + 1
            out["devices"]["smartphone" if v["mobile"] else "desktop"] += 1
            for g in v["goals"]:
                out["goal_conversions"][names[g]] = out["goal_conversions"].get(names[g], 0) + 1
            if v["campaign"]:
                c = out["campaigns"].setdefault(v["campaign"], {"visits": 0, "visits_converted": 0})
                c["visits"] += 1
                c["visits_converted"] += 1 if v["goals"] else 0
        for c in out["campaigns"].values():
            c["conversion_rate_pct"] = round(100 * c["visits_converted"] / c["visits"], 2)
        out["visits_converted"] = sum(1 for v in vs if v["goals"])
        out["goal_conversions_total"] = sum(out["goal_conversions"].values())
        for k in ("channels", "landing_pages"):
            out[k] = dict(sorted(out[k].items(), key=lambda kv: -kv[1]))
        return out

    months = ["2026-08", "2026-09", "2026-10"]
    gt = {"generated_from": "provision.py visit plan (expected values; verify with verify.py)",
          "sites": {str(s): {"name": SITES[s]["name"],
                             "months": {m: agg(s, m) for m in months if any(
                                 v["site"] == s and v["day"].strftime("%Y-%m") == m for v in visits)}}
                    for s in SITES},
          "page_load_ms_site1": {p: LOAD_MS[p] for p in sorted({v["landing"] for v in visits if v["site"] == 1})},
          "slowest_page_site1": "/size-guide",
          "stopped_page": {"site": 1, "path": "/gift-cards", "last_hit_day": str(GIFT_LAST)},
          "archived_range": "2026-09-01,2026-10-31",
          "unarchived_month": "2026-08 (site 1)"}
    o = gt["sites"]
    gt["more_traffic_october"] = max(o, key=lambda s: o[s]["months"]["2026-10"]["visits"])
    oct_c = o["1"]["months"]["2026-10"]["campaigns"]
    gt["best_campaign_october_site1"] = max(oct_c, key=lambda c: oct_c[c]["conversion_rate_pct"])
    return gt


def seed():
    env = load_env()
    su = env["MATOMO_SUPERUSER_TOKEN"]
    visits = build_visits()
    reqs = to_requests(visits, su)
    for i in range(0, len(reqs), 200):
        body = json.dumps({"requests": reqs[i:i + 200], "token_auth": su}).encode()
        r = urllib.request.Request(f"{BASE}/matomo.php", body, {"Content-Type": "application/json"})
        with urllib.request.urlopen(r, timeout=600) as resp:
            res = json.loads(resp.read().decode())
        if res.get("status") != "success" or res.get("invalid"):
            raise SystemExit(f"tracking batch {i}: {res}")
    with open(os.path.join(HERE, "ground_truth.json"), "w") as f:
        json.dump(ground_truth(visits), f, indent=2)
        f.write("\n")
    print(f"sent {len(reqs)} tracking requests for {len(visits)} visits; wrote ground_truth.json")


if __name__ == "__main__":
    {"users": provision_users, "seed": seed}[sys.argv[1]]()
