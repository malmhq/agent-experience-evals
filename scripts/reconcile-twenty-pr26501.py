"""Publish a traceable view of the two recovered PR #26501 OpenCode trials."""

import json
import shutil
from collections import Counter
from datetime import datetime, timezone
from html import escape
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "reports/evaluations/twenty-pr26501-05d565a5"
RECOVERY_RUN = "eval-2026-09-26T093848250-f58fcd20"
RECOVERY_SOURCE = (
    Path.home()
    / ".intermesh/evaluations/twenty-pr26501-open-code-recovery/runs"
    / RECOVERY_RUN
    / "results"
)
RECOVERY_DIR = BASE / "recovery"
OUT = BASE / "reconciled"
REPLACED = {
    "opportunity-follow-up-priorities",
    "opportunity-outreach-readiness",
}
LABELS = {
    "opportunity-board-overview": "Opportunity board overview",
    "screening-opportunity-review": "Screening opportunity review",
    "meeting-opportunity-briefing": "Meeting opportunity briefing",
    "deferred-opportunity-review": "Deferred opportunity review",
    "opportunity-follow-up-priorities": "Opportunity follow-up priorities",
    "opportunity-outreach-readiness": "Opportunity outreach readiness",
}


def summary(trials):
    counts = Counter(entry["trial"]["result"] for entry in trials)
    assessed = counts["passed"] + counts["failed"]
    total = len(trials)
    return {
        "passed": counts["passed"],
        "failed": counts["failed"],
        "unassessable": counts["unassessable"],
        "total": total,
        "assessed": assessed,
        "pass_rate": round(100 * counts["passed"] / assessed, 2),
        "coverage": round(100 * assessed / total, 2),
    }


def main():
    original = json.loads((BASE / "results.json").read_text())
    recovery = json.loads((RECOVERY_SOURCE / "results.json").read_text())
    assert original["run"]["run_id"] == "eval-2026-09-26T081930109-cf8617a0"
    assert recovery["run"]["run_id"] == RECOVERY_RUN
    assert recovery["run"]["status"] == "completed"
    assert len(original["run"]["trials"]) == 54
    assert len(recovery["run"]["trials"]) == 2

    original_config = json.loads(
        (ROOT / ".intermesh/evaluations/twenty-pr26501-05d565a5/eval.json").read_text()
    )
    recovery_config = json.loads(
        (ROOT / ".intermesh/evaluations/twenty-pr26501-open-code-recovery/eval.json").read_text()
    )
    assert original_config["interface"] == recovery_config["interface"]
    assert recovery_config["coding_agents"] == [original_config["coding_agents"][1]]
    assert recovery_config["scenarios"] == [
        scenario for scenario in original_config["scenarios"] if scenario["id"] in REPLACED
    ]
    assert recovery_config["settings"] == {"repetitions": 1, "concurrency": 1}

    replacements = {trial["scenario_id"]: trial for trial in recovery["run"]["trials"]}
    assert set(replacements) == REPLACED
    trials = []
    for original_trial in original["run"]["trials"]:
        replace = (
            original_trial["coding_agent"] == "opencode"
            and original_trial["repetition"] == 3
            and original_trial["scenario_id"] in REPLACED
        )
        trial = replacements[original_trial["scenario_id"]] if replace else original_trial
        if replace:
            assert original_trial["execution_status"] == "failed"
            assert original_trial["result"] == "unassessable"
            assert trial["execution_status"] == "completed"
            assert trial["coding_agent"] == original_trial["coding_agent"]
            assert trial["model"] == original_trial["model"]
        trials.append(
            {
                "original_slot_id": original_trial["trial_id"],
                "source": "recovery" if replace else "original",
                "source_run_id": recovery["run"]["run_id"] if replace else original["run"]["run_id"],
                "trial": trial,
            }
        )

    assert sum(item["source"] == "recovery" for item in trials) == 2
    agents = [agent["coding_agent"] for agent in original["run"]["coding_agents"]]
    result = {
        "schema_version": "twenty-reconciled-results/1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "description": "54 original trial slots; two DeepSeek HTTP 402 interruptions replaced by independent OpenCode attempts. This is a reconciled comparison, not one Intermesh run.",
        "candidate_commit": "05d565a58b81bff74b12c5a2b950e832869dcdc2",
        "sources": {
            "original": {
                "run_id": original["run"]["run_id"],
                "status": original["run"]["status"],
                "results": "../results.json",
                "report": "../results.html",
            },
            "recovery": {
                "run_id": RECOVERY_RUN,
                "status": recovery["run"]["status"],
                "results": "../recovery/results.json",
                "report": "../recovery/results.html",
            },
        },
        "summary": summary(trials),
        "coding_agents": [
            {
                "coding_agent": agent,
                "model": original["run"]["coding_agents"][index]["model"],
                "summary": summary([item for item in trials if item["trial"]["coding_agent"] == agent]),
            }
            for index, agent in enumerate(agents)
        ],
        "trials": trials,
    }
    assert result["summary"]["total"] == 54
    assert result["summary"]["passed"] == 32
    assert result["summary"]["failed"] == 21
    assert result["summary"]["unassessable"] == 1

    RECOVERY_DIR.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(RECOVERY_SOURCE / "report.html", RECOVERY_DIR / "results.html")
    shutil.copyfile(RECOVERY_SOURCE / "results.json", RECOVERY_DIR / "results.json")
    (OUT / "results.json").write_text(json.dumps(result, indent=2) + "\n")

    rows = []
    for scenario in original_config["scenarios"]:
        cells = []
        for agent in agents:
            subset = [
                item for item in trials
                if item["trial"]["scenario_id"] == scenario["id"]
                and item["trial"]["coding_agent"] == agent
            ]
            assert len(subset) == 3
            parts = []
            for item in subset:
                trial = item["trial"]
                label = {"passed": "Pass", "failed": "Fail", "unassessable": "Unassessable"}[trial["result"]]
                badge = '<sup title="Independent recovery attempt">↻</sup>' if item["source"] == "recovery" else ""
                parts.append(f'<span class="pill {escape(trial["result"])}" title="{escape(item["original_slot_id"])}">{label}{badge}</span>')
            cells.append(f"<td>{' '.join(parts)}</td>")
        rows.append(f"<tr><th scope=\"row\">{escape(LABELS[scenario['id']])}</th>{''.join(cells)}</tr>")

    stats = result["summary"]
    html = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Twenty PR #26501 — reconciled evaluation</title>
<style>
:root{{font-family:system-ui,-apple-system,sans-serif;color:#24302c;background:#fafaf8}}body{{max-width:1120px;margin:48px auto;padding:0 24px;line-height:1.5}}h1{{font-size:2rem;letter-spacing:-.03em;margin-bottom:0}}.sub{{color:#59635d;margin-top:6px}}.score{{display:flex;gap:28px;flex-wrap:wrap;margin:34px 0}}.score strong{{display:block;font-size:2rem;line-height:1.1}}.pass-text{{color:#20724b}}.fail-text{{color:#b24739}}.muted{{color:#68716b}}table{{width:100%;border-collapse:collapse;background:white}}th,td{{padding:14px 12px;border-bottom:1px solid #e3e7e1;text-align:left}}thead th{{font-size:.9rem;color:#526059}}tbody th{{font-weight:500}}.pill{{display:inline-block;padding:3px 8px;border-radius:999px;font-size:.8rem;margin:2px;white-space:nowrap}}.passed{{background:#e5f3e9;color:#16613d}}.failed{{background:#fbeae6;color:#a43b2e}}.unassessable{{background:#f7edd3;color:#775c13}}.note{{background:#eef2eb;border-left:3px solid #748d74;padding:14px 18px;margin:26px 0}}a{{color:#275a70}}section{{margin-top:36px}}code{{font-size:.9em}}@media(max-width:760px){{table{{display:block;overflow-x:auto}}.score{{gap:18px}}}}
</style></head><body>
<h1>Twenty PR #26501 evaluation</h1><p class="sub">Reconciled view · pinned commit <code>05d565a5</code> · 6 tasks × 3 agents × 3 attempts</p>
<div class="score"><div><strong class="pass-text">{stats['passed']}</strong>passed</div><div><strong class="fail-text">{stats['failed']}</strong>failed</div><div><strong>{stats['unassessable']}</strong>unassessable</div><div><strong>{stats['coverage']}%</strong>assessed coverage</div></div>
<p class="note">The original 54-attempt run had two OpenCode attempts interrupted by DeepSeek HTTP 402 (insufficient balance). They were rerun separately against the same pinned candidate, CRM snapshot, model, prompts, and checks. The ↻ mark identifies those replacement attempts. This page combines results for comparison; it is <strong>not a single Intermesh run</strong>. One other attempt remains unassessable.</p>
<table><thead><tr><th scope="col">Task</th><th scope="col">Codex · GPT-6 Luna</th><th scope="col">OpenCode · DeepSeek V4 Pro</th><th scope="col">Claude Code · Haiku 4.5</th></tr></thead><tbody>{''.join(rows)}</tbody></table>
<section><h2>What changed in the retry</h2><p><strong>Follow-up priorities:</strong> passed. <strong>Outreach readiness:</strong> failed because the agent described contacts as unusable even though retrieved records included LinkedIn links. The failure is a task assessment, not a provider outage.</p></section>
<section><h2>Evidence and data</h2><p><a href="../results.html">Original detailed report</a> · <a href="../recovery/results.html">Two-trial recovery report</a> · <a href="results.json">Reconciled results JSON</a> · <a href="../results.json">Original JSON</a> · <a href="../recovery/results.json">Recovery JSON</a></p><p class="muted">The JSON identifies the source run and trial for every slot. The original reports remain unchanged.</p></section>
</body></html>"""
    (OUT / "results.html").write_text(html)
    print(json.dumps({"summary": stats, "report": str(OUT / "results.html")}))


if __name__ == "__main__":
    main()
