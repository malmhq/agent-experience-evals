import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

test("native backfills preserve original trial evidence and pass rates", async () => {
  const root = join(process.cwd(), "reports/evaluations");
  const originals = new Map();
  const currentReports = [];
  for (const directory of await readdir(root)) {
    const report = JSON.parse(
      await readFile(join(root, directory, "results.json"), "utf8"),
    );
    if (report.schema_version === "1.0.0")
      originals.set(report.run.run_id, report);
    else currentReports.push(report);
  }
  let verifiedBackfills = 0;
  for (const backfill of currentReports) {
    const original = originals.get(backfill.run.run_id);
    if (!original) continue;
    verifiedBackfills++;
    const trials = new Map();
    for (const trial of original.run.trials) trials.set(trial.trial_id, trial);
    const expected = [];
    let correctedErrors = 0;
    for (const trial of backfill.run.trials) {
      const previous = trials.get(trial.trial_id);
      assert.ok(previous, "Backfill cannot add trial evidence.");
      const current = { ...trial };
      delete current.trace;
      const recorded = { ...previous };
      if (previous.result === "unassessable" && current.result === "error") {
        assert.equal(previous.execution_status, "failed");
        recorded.result = "error";
        correctedErrors++;
      }
      assert.deepStrictEqual(current, recorded);
      expected.push(recorded);
    }
    assert.equal(expected.length, original.run.trials.length);
    assert.deepStrictEqual(backfill.run.summary, {
      ...original.run.summary,
      errors: original.run.summary.errors + correctedErrors,
      unassessable: original.run.summary.unassessable - correctedErrors,
    });
  }
  assert.ok(verifiedBackfills > 0, "Historical backfills must be verified.");
});
