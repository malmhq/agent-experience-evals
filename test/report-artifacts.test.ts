import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { validateReportArtifacts } from "../src/report-artifacts.ts";

test("validates original Intermesh report pairs without transforming them", async () => {
  const root = await mkdtemp(join(tmpdir(), "intermesh-report-"));
  const report = join(root, "example-2026-09-26T000000000Z");
  await mkdir(report);
  await writeFile(
    report + "/results.json",
    '{"run":{"run_id":"eval-example"}}',
  );
  await writeFile(
    report + "/results.html",
    "<!doctype html><title>Report</title>",
  );

  assert.equal(await validateReportArtifacts(root), 1);
});
