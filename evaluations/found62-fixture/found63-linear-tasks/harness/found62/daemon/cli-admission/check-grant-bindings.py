"""Validate FOUND-62 attempt bindings before the controller delivers credentials.

Run this against `attempt-bindings.json` (and again with `--retry` after
`retry-six.ts`). It rejects the earlier shared-credential draft: a document that
delivers one bearer or one grant to several attempts cannot identify a
controller-owned attempt, so it is not a valid assignment.

    rtk proxy python3 .local/factory/found62/daemon/cli-admission/check-grant-bindings.py \
      .local/factory/found62/daemon/cli-admission/state-six/attempt-bindings.json
"""
import argparse
import json
import sys
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bindings")
    parser.add_argument("--retry", action="store_true")
    arguments = parser.parse_args()

    document = json.loads(Path(arguments.bindings).read_text())
    if document.get("protocol") != "found62_attempt_bindings_v1":
        sys.exit("Unknown attempt binding protocol.")
    if "grants" in document or "credentials" in document:
        sys.exit("Shared-credential grants are not a per-attempt binding.")
    if "bearer_sha256" in json.dumps(document):
        sys.exit("A shared bearer fingerprint cannot bind one attempt.")

    trials = document.get("trials")
    if not isinstance(trials, list) or len(trials) != 6:
        sys.exit("Expected six controller-owned trials.")
    if sorted(trial["trial_ordinal"] for trial in trials) != list(range(6)):
        sys.exit("Trial ordinals must be exactly 0..5.")
    if len({trial["trial_id"] for trial in trials}) != 6:
        sys.exit("A logical trial appears twice.")
    writable_trials = [trial for trial in trials if trial["trial_id"].startswith("scenario-2-")]
    read_only_issues = {
        trial["issue_id"] for trial in trials if not trial["trial_id"].startswith("scenario-2-")
    }
    if (
        len({trial["issue_id"] for trial in writable_trials}) != len(writable_trials)
        or len({trial["expected_title"] for trial in writable_trials}) != len(writable_trials)
        or any(trial["issue_id"] in read_only_issues for trial in writable_trials)
    ):
        sys.exit("Writable trials must have distinct issues and titles that no read-only trial shares.")
    for trial in trials:
        attempts = trial.get("attempts")
        if not isinstance(attempts, list) or not attempts or attempts != sorted(set(attempts)):
            sys.exit(f"Attempt list for {trial['trial_id']} is not distinct and ordered.")

    retried = [trial for trial in trials if trial["attempts"] != [1]]
    if arguments.retry:
        block = document.get("retry")
        if not block or len(retried) != 1:
            sys.exit("Retry state must name exactly one rotated trial.")
        target = retried[0]
        if block.get("trial_id") != target["trial_id"] or 2 not in target["attempts"]:
            sys.exit("Retry trial or attempt is inconsistent.")
        if (
            block.get("issue_id") != target["issue_id"]
            or block.get("expected_title") != target["expected_title"]
        ):
            sys.exit("Retry must keep the original issue and title.")
    elif retried:
        sys.exit("The initial binding admits only attempt 1.")

    suffix = " with one rotated retry." if arguments.retry else "."
    print(f"{len(trials)} distinct controller-owned attempt bindings{suffix}")


if __name__ == "__main__":
    main()
