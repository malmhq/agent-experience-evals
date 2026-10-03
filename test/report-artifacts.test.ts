import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  readReportArtifactFiles,
  validateReportArtifacts,
} from "../src/report-artifacts.ts";

test("validates original Intermesh report pairs without transforming them", async () => {
  const root = await mkdtemp(join(tmpdir(), "intermesh-report-"));
  const report = join(root, "example-2026-09-26T000000000Z");
  await mkdir(report);
  await writeFile(
    report + "/results.json",
    '{"schema_version":"1.0.0","run":{"run_id":"eval-example"}}',
  );
  await writeFile(
    report + "/results.html",
    "<!doctype html><title>Report</title>",
  );

  assert.equal(await validateReportArtifacts(root), 1);
});

test("public bundles publish only the HTML, manifest and referenced traces", async () => {
  const root = await mkdtemp(join(tmpdir(), "intermesh-public-bundle-"));
  const directory = join(root, "eval-example");
  await mkdir(join(directory, "traces"), { recursive: true });
  const manifest = {
    schema_version: "0.1.0",
    evaluation_id: "example",
    report: "report.html",
    run: {
      run_id: "eval-example",
      trials: [
        {
          trial_id: "trial-1",
          scenario_id: "case-1",
          trace: { status: "available", path: "traces/trial-1.json" },
        },
        {
          trial_id: "trial-2",
          scenario_id: "case-1",
          trace: { status: "unavailable" },
        },
      ],
    },
  };
  await writeFile(join(directory, "results.json"), JSON.stringify(manifest));
  await writeFile(
    join(directory, "report.html"),
    "<!doctype html><title>Report</title>",
  );
  const trace = {
    evaluation_id: "example",
    run_id: "eval-example",
    trial_id: "trial-1",
    scenario_id: "case-1",
  };
  await writeFile(
    join(directory, "traces/trial-1.json"),
    JSON.stringify(trace),
  );
  assert.deepStrictEqual(await readReportArtifactFiles(directory), [
    "results.json",
    "report.html",
    "traces/trial-1.json",
  ]);
  assert.equal(await validateReportArtifacts(root), 1);

  await writeFile(
    join(directory, "traces/trial-1.json"),
    JSON.stringify({ ...trace, run_id: "other-run" }),
  );
  await assert.rejects(readReportArtifactFiles(directory), /Trace identity/u);
  await writeFile(
    join(directory, "traces/trial-1.json"),
    JSON.stringify(trace),
  );
  await writeFile(
    join(directory, "results.json"),
    JSON.stringify({
      ...manifest,
      run: {
        ...manifest.run,
        trials: [
          {
            ...manifest.run.trials[0],
            trace: { status: "available", path: "../run.json" },
          },
        ],
      },
    }),
  );
  await assert.rejects(readReportArtifactFiles(directory), /Trace path/u);
  await writeFile(join(directory, "results.json"), JSON.stringify(manifest));
  await writeFile(join(directory, "logs.jsonl"), "private evidence");
  await assert.rejects(
    readReportArtifactFiles(directory),
    /Unexpected artifact/u,
  );
});
