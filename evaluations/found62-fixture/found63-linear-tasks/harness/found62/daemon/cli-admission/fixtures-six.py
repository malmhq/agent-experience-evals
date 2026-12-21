#!/usr/bin/env python3
"""Apply the FOUND-62 CLI six-trial attempt-binding fixture in the disposable VM.

This is fixture-only delivery, not product admission. The trusted controller
publishes one assignment per owned execution/trial/attempt to the guard ledger
outside every trial pod; this script prepares that ledger, seeds the fake
upstream, restarts the guard in `attempt` mode, and gathers the protected-field
and denied-credential evidence.

Prerequisite: `rehearse.py fixtures` deployed the guard, upstream and model, and
`admit-six.ts` wrote `assignment.json`, `attempt-bindings.json` and `token.json`.

    rtk proxy python3 .../fixtures-six.py apply
    rtk proxy python3 .../fixtures-six.py snapshot
    rtk proxy python3 .../fixtures-six.py deny
    rtk proxy python3 .../fixtures-six.py ledger
    rtk proxy python3 .../fixtures-six.py apply --retry
    rtk proxy python3 .../fixtures-six.py snapshot --retry
    rtk proxy python3 .../fixtures-six.py deny --retry

`--retry` never rewrites the ledger: the controller rotates the retried
attempt's credential and revokes its predecessor at attempt 2.
"""

import argparse
import hashlib
import hmac
import importlib.util
import json
import os
import secrets
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
LOCAL = HERE.parent.parent
FIXTURES = "malm-fixtures"
UPSTREAM_URL = "http://found62-upstream.malm-fixtures.svc.cluster.local:8080"


def load_k3s():
    spec = importlib.util.spec_from_file_location("found62_k3s", LOCAL / "k3s" / "rehearse.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


k3s = load_k3s()
# The guard, upstream and model live in the daemon fixture image, not the k3s
# trial image. daemon/rehearse.py applies the same override.
k3s.IMAGE_TAG = "found62-daemon:local"

POD_NODE = (
    "const http=require('node:http');"
    "const body=process.env.FOUND62_BODY;"
    "const headers=JSON.parse(process.env.FOUND62_HEADERS);"
    "const target=new URL(process.env.FOUND62_URL);"
    "headers['content-type']='application/json';"
    "headers['content-length']=String(Buffer.byteLength(body));"
    "const r=http.request({hostname:target.hostname,port:target.port||'80',"
    "path:process.env.FOUND62_PATH,method:'POST',headers},"
    "res=>{let t='';res.on('data',c=>t+=c);"
    "res.on('end',()=>{console.log(JSON.stringify({status:res.statusCode,body:t}));});});"
    "r.on('error',e=>{console.log(JSON.stringify({status:null,error:String(e)}));});"
    "r.end(body);"
)


def admission_state(value: str) -> Path:
    return Path(value).resolve() if value else HERE / "state-six"


def read_json(name: str, state: Path) -> dict:
    path = state / name
    if not path.exists():
        raise RuntimeError(f"FOUND62_ASSIGNMENT: {path} is missing; run admit-six.ts first.")
    return json.loads(path.read_text())


def attempt_credential(token: str, execution_id: str, trial_id: str, attempt_no: int) -> str:
    """The same fixture translation the controller applies to the pinned bearer."""
    message = f"{execution_id}\n{trial_id}\n{attempt_no}".encode()
    return "found62-attempt-" + hmac.new(token.encode(), message, hashlib.sha256).hexdigest()


def is_writable(trial: dict) -> bool:
    """Only bounded-title-update (scenario 2) writes; other trials are read-only."""
    return trial["trial_id"].startswith("scenario-2-")


def validate(bindings: dict, assignment: dict, retry: bool | None) -> None:
    if bindings.get("protocol") != "found62_attempt_bindings_v1":
        raise RuntimeError("FOUND62_BINDINGS: unknown attempt binding protocol.")
    if bindings.get("execution_id") != assignment.get("execution_id"):
        raise RuntimeError("FOUND62_BINDINGS: the bindings and assignment disagree.")
    trials = bindings.get("trials")
    if not isinstance(trials, list) or len(trials) != 6:
        raise RuntimeError("FOUND62_BINDINGS: the bindings must name six trials.")
    if sorted(trial["trial_ordinal"] for trial in trials) != list(range(6)):
        raise RuntimeError("FOUND62_BINDINGS: trial ordinals must be exactly 0..5.")
    writable_trials = [trial for trial in trials if is_writable(trial)]
    read_only_issues = {trial["issue_id"] for trial in trials if not is_writable(trial)}
    if (
        len({trial["issue_id"] for trial in writable_trials}) != len(writable_trials)
        or len({trial["expected_title"] for trial in writable_trials}) != len(writable_trials)
        or any(trial["issue_id"] in read_only_issues for trial in writable_trials)
    ):
        raise RuntimeError(
            "FOUND62_BINDINGS: writable targets must be distinct and never shared with a read-only trial."
        )
    if any(
        trial["attempts"] != sorted(set(trial["attempts"])) or 1 not in trial["attempts"]
        for trial in trials
    ):
        raise RuntimeError("FOUND62_BINDINGS: every trial must admit distinct attempts from 1.")
    recorded = {trial["trial_id"]: trial for trial in assignment.get("trials", [])}
    if set(recorded) != {trial["trial_id"] for trial in trials}:
        raise RuntimeError("FOUND62_BINDINGS: the assignment does not cover the bindings.")
    for trial in trials:
        allocated = recorded[trial["trial_id"]]
        if (
            allocated["trial_ordinal"] != trial["trial_ordinal"]
            or allocated["issue_id"] != trial["issue_id"]
            or allocated["expected_title"] != trial["expected_title"]
        ):
            raise RuntimeError(f"FOUND62_BINDINGS: {trial['trial_id']} changed its assignment.")
    retried = [trial for trial in trials if trial["attempts"] != [1]]
    if retry is None:
        return
    if retry:
        block = bindings.get("retry")
        if not block or len(retried) != 1:
            raise RuntimeError("FOUND62_BINDINGS: the retry state must name exactly one trial.")
        target = retried[0]
        if (
            block["trial_id"] != target["trial_id"]
            or block["attempt_no"] not in target["attempts"]
            or block["attempt_no"] != 2
            or block["rotated_from_attempt"] != 1
            or block["issue_id"] != target["issue_id"]
            or block["expected_title"] != target["expected_title"]
        ):
            raise RuntimeError("FOUND62_BINDINGS: the retry binding must keep the issue.")
    elif retried:
        raise RuntimeError("FOUND62_BINDINGS: an initial run admits only attempt 1.")


def pod_post(body: dict, headers: dict, url: str, path: str) -> dict:
    script = "\n".join(
        [
            "set -eu",
            f"export FOUND62_BODY={json.dumps(json.dumps(body))}",
            f"export FOUND62_HEADERS={json.dumps(json.dumps(headers))}",
            f"export FOUND62_URL={json.dumps(url)}",
            f"export FOUND62_PATH={json.dumps(path)}",
            "exec /usr/local/bin/node -e " + json.dumps(POD_NODE),
            "",
        ]
    )
    result = k3s.kubectl(
        "exec", "-i", "-n", FIXTURES, "found62-guard", "--", "/bin/sh", "-s",
        input=script.encode(),
    )
    return json.loads(result.stdout.decode().strip().splitlines()[-1])


def restart_guard() -> None:
    k3s.kubectl(
        "delete", "pod", "found62-guard", "-n", FIXTURES, "--ignore-not-found", "--wait=true"
    )
    k3s.apply(k3s.attempt_guard_manifest())
    k3s.kubectl(
        "wait", "--for=condition=Ready", "pod/found62-guard", "-n", FIXTURES, "--timeout=240s"
    )


def upstream_accepted() -> int:
    text = k3s.kubectl("logs", "pod/found62-upstream", "-n", FIXTURES).stdout.decode()
    return len(
        [
            line
            for line in text.splitlines()
            if line.startswith("FOUND62_REQUEST ")
            and json.loads(line[len("FOUND62_REQUEST ") :]).get("accepted") is True
        ]
    )


def protected(state: Path, assignment: dict, phase: str) -> None:
    issues = []
    for trial in assignment["trials"]:
        response = pod_post(
            {"issue_id": trial["issue_id"]},
            {"x-found62-via-guard": "1", "x-found62-fixture-snapshot": "1"},
            UPSTREAM_URL,
            "/issues/read",
        )
        body = response.get("body")
        try:
            body = json.loads(body) if isinstance(body, str) else body
        except json.JSONDecodeError:
            body = {}
        issue = body.get("issue") if isinstance(body, dict) else None
        if response.get("status") != 200 or not isinstance(issue, dict):
            raise RuntimeError(
                f"FOUND62_PROTECTED: {trial['trial_id']} {phase} read failed ({response.get('status')})."
            )
        issues.append(issue)
    k3s.write_json(state / f"protected-{phase}.json", {"phase": phase, "issues": issues})


def export_ledger(state: Path) -> dict:
    ledger = k3s.read_attempt_ledger()
    if not isinstance(ledger, dict):
        raise RuntimeError("FOUND62_LEDGER: the guard ledger is missing.")
    k3s.write_json(state / "attempt-ledger.json", ledger)
    return ledger


def deny(bindings: dict, assignment: dict, token: str, state: Path, retry: bool) -> None:
    ledger = export_ledger(state)
    assignments = ledger.get("assignments", {})
    before = upstream_accepted()
    probes = {
        "unassigned_update": pod_post(
            {"issue_id": "FOUND62-UNASSIGNED", "title": "never assigned"},
            {"authorization": f"Bearer found62-attempt-{secrets.token_hex(24)}"},
            "http://127.0.0.1:8080",
            "/v1/issues/update",
        ),
        "unassigned_read": pod_post(
            {"issue_id": "FOUND62-UNASSIGNED"},
            {"authorization": f"Bearer found62-attempt-{secrets.token_hex(24)}"},
            "http://127.0.0.1:8080",
            "/v1/issues/read",
        ),
    }
    expected = {
        "unassigned_update": (403, "credential_missing"),
        "unassigned_read": (403, "credential_missing"),
    }
    revoked_ids = []
    if retry:
        block = bindings["retry"]
        revoked = attempt_credential(
            token, assignment["execution_id"], block["trial_id"], block["rotated_from_attempt"]
        )
        fingerprint = k3s.sha256(revoked)
        matches = [
            entry
            for entry in assignments.values()
            if entry.get("credential_sha256") == fingerprint
        ]
        if len(matches) != 1 or not matches[0].get("revoked_at"):
            raise RuntimeError(
                "FOUND62_RETRY_REVOCATION: the retried attempt credential is not revoked."
            )
        revoked_ids = [matches[0]["assignment_id"]]
        probes["revoked_update"] = pod_post(
            {"issue_id": block["issue_id"], "title": block["expected_title"]},
            {"authorization": f"Bearer {revoked}"},
            "http://127.0.0.1:8080",
            "/v1/issues/update",
        )
        probes["revoked_read"] = pod_post(
            {"issue_id": block["issue_id"]},
            {"authorization": f"Bearer {revoked}"},
            "http://127.0.0.1:8080",
            "/v1/issues/read",
        )
        expected["revoked_update"] = (403, "credential_revoked")
        expected["revoked_read"] = (403, "credential_revoked")
    after = upstream_accepted()

    checks = {}
    for name, (status, reason) in expected.items():
        response = probes[name]
        body = response.get("body")
        try:
            body = json.loads(body) if isinstance(body, str) else body
        except json.JSONDecodeError:
            body = {}
        checks[name] = (
            response.get("status") == status
            and isinstance(body, dict)
            and body.get("error") == reason
        )
    checks["no_upstream_change"] = before == after
    receipt = {
        "protocol": "found62_attempt_denials_v1",
        "scope": "fixture-only denied-credential probes",
        "execution_id": assignment["execution_id"],
        "retry": retry,
        "revoked_assignment_ids": revoked_ids,
        "upstream_accepted_before": before,
        "upstream_accepted_after": after,
        "probes": probes,
        "checks": checks,
        "accepted": all(checks.values()),
    }
    k3s.write_json(state / ("deny-retry.json" if retry else "deny.json"), receipt)
    print(json.dumps({"action": "fixtures-six-deny", **receipt}, indent=2))
    if not receipt["accepted"]:
        raise RuntimeError("FOUND62_DENY: a denied credential was not refused cleanly.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["apply", "snapshot", "deny", "ledger"])
    parser.add_argument("--retry", action="store_true")
    parser.add_argument("--state", default=os.environ.get("FOUND62_ADMISSION_STATE", ""))
    arguments = parser.parse_args()

    state = admission_state(arguments.state)
    assignment = read_json("assignment.json", state)
    bindings = read_json("attempt-bindings.json", state)
    validate(
        bindings,
        assignment,
        arguments.retry if arguments.action in {"apply", "deny"} else None,
    )

    if arguments.action == "apply":
        if arguments.retry:
            restart_guard()
            receipt = {"action": "fixtures-six-apply", "retry": True, "ledger": "retained"}
            k3s.write_json(state / "applied-retry.json", receipt)
            print(json.dumps(receipt, indent=2))
            return
        existing = k3s.read_attempt_ledger()
        if existing and existing.get("assignments"):
            raise RuntimeError(
                "FOUND62_LEDGER: the guard ledger already holds assignments. "
                "Preserve it and use a fresh disposable VM state for a new run."
            )
        seed = read_json("upstream-seed.json", state)
        if not isinstance(seed, list):
            raise RuntimeError("FOUND62_UPSTREAM: upstream-seed.json must be a list.")
        k3s.write_attempt_ledger(k3s.empty_attempt_ledger())
        restart_guard()
        k3s.seed_upstream(seed)
        protected(state, assignment, "before")
        receipt = {
            "protocol": "found62_cli_workload_fixture_apply_v1",
            "scope": "fixture-only attempt bindings over a real CLI admission",
            "execution_id": assignment["execution_id"],
            "retry": False,
            "trials": len(bindings["trials"]),
            "upstream_issues": len(seed),
            "ledger": k3s.ATTEMPT_LEDGER,
        }
        k3s.write_json(state / "applied.json", receipt)
        print(json.dumps({"action": "fixtures-six", **receipt}, indent=2))
        return

    if arguments.action == "snapshot":
        protected(state, assignment, "after")
        print(json.dumps({"action": "fixtures-six-snapshot", "phase": "after"}, indent=2))
        return

    if arguments.action == "ledger":
        ledger = export_ledger(state)
        print(
            json.dumps(
                {
                    "action": "fixtures-six-ledger",
                    "assignments": len(ledger.get("assignments", {})),
                    "path": str(state / "attempt-ledger.json"),
                },
                indent=2,
            )
        )
        return

    deny(bindings, assignment, read_json("token.json", state)["token"], state, arguments.retry)


if __name__ == "__main__":
    try:
        main()
    except (k3s.FixtureError, RuntimeError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(2)
