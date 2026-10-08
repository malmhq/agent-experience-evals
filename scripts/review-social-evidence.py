"""Offline evidence checks. No API requests, model calls, or changes to native verdicts."""
import argparse
import csv
import hashlib
import json
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path


def normalized(text):
    return " ".join(unicodedata.normalize("NFC", text).split())


def strings(value):
    if isinstance(value, str):
        yield value
        if value.lstrip().startswith(("{", "[")):
            try:
                nested = json.loads(value)
            except json.JSONDecodeError:
                pass
            else:
                yield from strings(nested)
    elif isinstance(value, dict):
        for item in value.values():
            yield from strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from strings(item)


def payload(content):
    if not isinstance(content, str):
        return content
    text = content.split("Output:\n", 1)[-1].strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return text


def cited_ids(memo):
    found = set()
    for start, end in re.findall(r"\b(E\d+)\s*[–-]\s*(?:E)?(\d+)\b", memo):
        width = len(start) - 1
        for number in range(int(start[1:]), int(end) + 1):
            found.add("E" + str(number).zfill(width))
    found.update(re.findall(r"\bE\d+\b", memo))
    return found


def audit(run_dir):
    saved = json.loads((run_dir / "run.json").read_text())
    config = saved["config"]
    company = config.get("company", config.get("subject", {}).get("company", {}))
    reviews = []
    for file in sorted((run_dir / "trials").glob("*.json")):
        trial = json.loads(file.read_text())
        harbor = Path(trial["harbor_directory"])
        artifacts = harbor / "steps/task/artifacts/workspace/output"
        trajectory_file = harbor / "steps/task/agent/trajectory.json"
        required = [artifacts / name for name in ["evidence.csv", "memo.md", "collection.json"]]
        if not trajectory_file.exists() or not all(p.exists() for p in required):
            reviews.append({"trial_id": trial["trial_id"], "status": "missing_evidence"})
            continue
        trajectory = json.loads(trajectory_file.read_text())
        responses = []
        calls = {}
        for step in trajectory["steps"]:
            for call in step.get("tool_calls", []):
                calls[call["tool_call_id"]] = call
            for result in (step.get("observation") or {}).get("results", []):
                call = calls.get(result.get("source_call_id"))
                if not call or call["function_name"] in {"exec_command", "write_stdin", "apply_patch", "list_mcp_resources", "list_mcp_resource_templates", "read_mcp_resource"}:
                    continue
                data = payload(result.get("content", ""))
                responses.append({"call_id": call["tool_call_id"], "tool": call["function_name"], "step_id": step["step_id"], "identity_text": json.dumps(data, ensure_ascii=False), "texts": [normalized(s) for s in strings(data)]})
        with required[0].open(newline="") as handle:
            rows = list(csv.DictReader(handle))
        memo = required[1].read_text()
        ids = [row["evidence_id"] for row in rows]
        scenario = next(s for s in config["scenarios"] if s["id"] == trial["scenario_id"])
        start_dates = {"spacex-investor-access": "2026-06-01", "bali-tourist-trap": "2026-01-01", "spotify-ai-music": "2026-08-11", "cr7-portugal": "2026-09-27"}
        start = datetime.fromisoformat(start_dates.get(trial["scenario_id"], "2026-09-01")).replace(tzinfo=timezone.utc)
        cutoff = datetime.fromisoformat("2026-10-06T23:59:59+00:00" if config["scenarios"].index(scenario) >= 7 else "2026-10-04T23:59:59+00:00")
        checks = []
        for row in rows:
            record_id = row.get("record_id", "")
            candidates = [r for r in responses if record_id and record_id in r["identity_text"]]
            passage = normalized(row.get("short_passage", ""))
            parts = [normalized(p) for p in re.split(r"\.\.\.|…", passage) if normalized(p)]
            matches = []
            for response in candidates:
                for text in response["texts"]:
                    position = 0
                    for part in parts:
                        index = text.find(part, position)
                        if index < 0:
                            break
                        position = index + len(part)
                    else:
                        if parts:
                            matches.append({k: response[k] for k in ["call_id", "tool", "step_id"]})
                            break
            try:
                date = datetime.fromisoformat(row["published_at"].replace("Z", "+00:00"))
                if date.tzinfo is None:
                    date = date.replace(tzinfo=timezone.utc)
                date_status = "in_window" if start <= date <= cutoff else "outside_window"
            except (ValueError, KeyError):
                date_status = "unknown"
            checks.append({"evidence_id": row["evidence_id"], "record_id": record_id, "quote_check": "exact_excerpt_found" if matches else "needs_review", "matching_response_calls": matches, "source_url_check": "found_in_response_for_record" if any(row.get("source_url") and row["source_url"] in r["identity_text"] for r in candidates) else "needs_review", "date_check": date_status, "date_verified_against_record": False, "word_count": len(passage.split())})
        findings = []
        for requirement in scenario["requirements"]:
            if requirement["kind"] == "interface-call-count":
                findings.append({"call_ceiling": requirement["expect"]["max_calls"]})
        reviews.append({"trial_id": trial["trial_id"], "scenario_id": trial["scenario_id"], "coding_agent": config["coding_agents"][trial["coding_agent_index"]]["coding_agent"], "checks": checks, "summary": {"passages": len(checks), "exact_excerpt_found": sum(c["quote_check"] == "exact_excerpt_found" for c in checks), "needs_review": sum(c["quote_check"] == "needs_review" for c in checks), "outside_window": sum(c["date_check"] == "outside_window" for c in checks), "unknown_dates": sum(c["date_check"] == "unknown" for c in checks), "duplicate_evidence_ids": sorted({i for i in ids if ids.count(i) > 1}), "missing_citation_ids": sorted(cited_ids(memo) - set(ids)), "platforms_in_ledger": sorted({r.get("platform", "").lower() for r in rows}), "mcp_response_records": len(responses)}, "manual_claim_support": "pending", "manual_checkpoint_coverage": "pending", "source_sha256": {"trajectory.json": hashlib.sha256(trajectory_file.read_bytes()).hexdigest(), **{p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in required}}, "configured_limits": findings})
    return {"provider": company.get("name"), "evaluation_id": saved["evaluation_id"], "source_run_id": saved["run_id"], "method": "offline_record_scoped_excerpt_checks", "limitations": ["Excerpt matches are within a response containing the record ID; attribution to the exact nested record still needs review.", "Missing matches are review flags, not proof of fabrication; transcripts may be segmented or responses clipped.", "Dates are ledger checks, not yet confirmed against source-record timestamps.", "This checks evidence preservation, not the truth of social allegations or causal provider responsibility."], "trials": reviews}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    result = audit(args.run_dir)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({"provider": result["provider"], "trials": [{"trial_id": t["trial_id"], "summary": t.get("summary"), "status": t.get("status", "checked")} for t in result["trials"]]}))
