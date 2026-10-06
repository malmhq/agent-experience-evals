import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  readReportArtifactFiles,
  validateReportArtifacts,
} from "../src/report-artifacts.ts";

const trace = {
  schema_version: "0.1.0",
  evaluation_id: "example",
  run_id: "eval-example",
  trial_id: "trial-1",
  scenario_id: "scenario-1",
};
const manifest = {
  schema_version: "0.1.0",
  evaluation_id: "example",
  report: "report.html",
  run: {
    run_id: "eval-example",
    company: {
      id: "example",
      name: "Example",
      logo_url: "https://example.com/logo.svg",
      product: { id: "example", name: "Example" },
    },
    scenarios: [{ id: "scenario-1", task: "Inspect the example." }],
    trials: [
      {
        trial_id: "trial-1",
        scenario_id: "scenario-1",
        trace: { status: "available", path: "traces/trial-1.json" },
      },
    ],
  },
};

const fixture = async (value: unknown = manifest, withTrace = true) => {
  const root = await mkdtemp(join(tmpdir(), "intermesh-report-"));
  const directory = join(root, "example-2026-09-26T000000000Z");
  await mkdir(directory);
  await writeFile(join(directory, "results.json"), JSON.stringify(value));
  await writeFile(
    join(directory, "report.html"),
    "<!doctype html><title>Report</title>",
  );
  if (withTrace) {
    await mkdir(join(directory, "traces"));
    await writeFile(
      join(directory, "traces/trial-1.json"),
      JSON.stringify(trace),
    );
  }
  return { root, directory };
};

test("publishes only the manifest, HTML and declared traces in existing named folders", async () => {
  const { root, directory } = await fixture();
  assert.deepStrictEqual(await readReportArtifactFiles(directory), [
    "results.json",
    "report.html",
    "traces/trial-1.json",
  ]);
  assert.equal(await validateReportArtifacts(root), 1);
});

test("accepts native 0.2.0 results with 0.1.0 traces", async () => {
  const { root } = await fixture({
    ...manifest,
    schema_version: "0.2.0",
  });
  assert.equal(await validateReportArtifacts(root), 1);
});

test("accepts unavailable traces without inventing an empty traces directory", async () => {
  const { directory } = await fixture(
    {
      ...manifest,
      run: {
        ...manifest.run,
        trials: [
          { ...manifest.run.trials[0], trace: { status: "unavailable" } },
        ],
      },
    },
    false,
  );
  assert.deepStrictEqual(await readReportArtifactFiles(directory), [
    "results.json",
    "report.html",
  ]);
});

test("accepts 0.2.0 results with original 0.1.0 public traces", async () => {
  const { root, directory } = await fixture({
    ...manifest,
    schema_version: "0.2.0",
  });
  assert.deepStrictEqual(await readReportArtifactFiles(directory), [
    "results.json",
    "report.html",
    "traces/trial-1.json",
  ]);
  assert.equal(await validateReportArtifacts(root), 1);
});

test("rejects legacy results rather than retaining a compatibility path", async () => {
  const { root } = await fixture({
    schema_version: "1.0.0",
    run: { run_id: "eval-example" },
  });
  await assert.rejects(validateReportArtifacts(root));
});

test("accepts the native CLI's empty trace directory when no trace is available", async () => {
  const { directory } = await fixture(
    {
      ...manifest,
      run: {
        ...manifest.run,
        trials: [
          { ...manifest.run.trials[0], trace: { status: "unavailable" } },
        ],
      },
    },
    false,
  );
  await mkdir(join(directory, "traces"));
  assert.deepStrictEqual(await readReportArtifactFiles(directory), [
    "results.json",
    "report.html",
  ]);
});

test("rejects missing identity metadata", async () => {
  const { root } = await fixture({
    ...manifest,
    run: { ...manifest.run, company: undefined },
  });
  await assert.rejects(validateReportArtifacts(root));
});

test("rejects duplicate trial IDs and unknown scenario references", async () => {
  for (const trials of [
    [...manifest.run.trials, ...manifest.run.trials],
    [{ ...manifest.run.trials[0], scenario_id: "unknown" }],
  ]) {
    const { root } = await fixture({
      ...manifest,
      run: { ...manifest.run, trials },
    });
    await assert.rejects(validateReportArtifacts(root));
  }
});

test("rejects trace traversal, missing files and mismatched trace identity", async () => {
  const value = structuredClone(manifest);
  value.run.trials[0]!.trace.path = "../private.json";
  const traversal = await fixture(value);
  await assert.rejects(readReportArtifactFiles(traversal.directory));
  const missing = await fixture(manifest, false);
  await assert.rejects(readReportArtifactFiles(missing.directory));
  for (const field of [
    "evaluation_id",
    "run_id",
    "trial_id",
    "scenario_id",
    "schema_version",
  ] as const) {
    const { directory } = await fixture();
    await writeFile(
      join(directory, "traces/trial-1.json"),
      JSON.stringify({ ...trace, [field]: "wrong" }),
    );
    await assert.rejects(readReportArtifactFiles(directory));
  }
});

test("rejects private files and undeclared trace files", async () => {
  for (const filename of ["run.json", "logs.jsonl", "traces/private.json"]) {
    const { directory } = await fixture();
    await writeFile(join(directory, filename), "{}");
    await assert.rejects(readReportArtifactFiles(directory));
  }
});

test("rejects the same recorded run in multiple folders", async () => {
  const { root } = await fixture();
  const duplicate = join(root, "duplicate");
  await mkdir(duplicate);
  await writeFile(join(duplicate, "results.json"), JSON.stringify(manifest));
  await writeFile(join(duplicate, "report.html"), "Report");
  await mkdir(join(duplicate, "traces"));
  await writeFile(
    join(duplicate, "traces/trial-1.json"),
    JSON.stringify(trace),
  );
  await assert.rejects(
    validateReportArtifacts(root),
    /Duplicate run identity/u,
  );
});

test("combined report traces retain source run and retry trial identities", async () => {
  const value = {
    ...manifest,
    kind: "latest-combined-results",
    source_run_ids: ["eval-retry"],
    run: {
      ...manifest.run,
      run_id: "comparison-example",
      trials: [
        {
          ...manifest.run.trials[0],
          source_run_id: "eval-retry",
          source_trial_id: "retry-trial",
        },
      ],
    },
  };
  const { directory } = await fixture(value);
  const sourceTrace = {
    ...trace,
    run_id: "eval-retry",
    trial_id: "retry-trial",
  };
  await writeFile(
    join(directory, "traces/trial-1.json"),
    JSON.stringify(sourceTrace),
  );
  assert.deepStrictEqual(await readReportArtifactFiles(directory), [
    "results.json",
    "report.html",
    "traces/trial-1.json",
  ]);
  for (const wrong of [
    trace,
    { ...sourceTrace, run_id: "comparison-example" },
  ]) {
    await writeFile(
      join(directory, "traces/trial-1.json"),
      JSON.stringify(wrong),
    );
    await assert.rejects(readReportArtifactFiles(directory));
  }
  for (const invalid of [
    { ...value, source_run_ids: ["eval-unrelated"] },
    { ...value, kind: undefined },
  ]) {
    await writeFile(join(directory, "results.json"), JSON.stringify(invalid));
    await assert.rejects(readReportArtifactFiles(directory));
  }
});

test("checks a declared trace hash as well as its identity", async () => {
  const { directory } = await fixture();
  const bytes = JSON.stringify(trace);
  const value = {
    ...manifest,
    run: {
      ...manifest.run,
      trials: [
        {
          ...manifest.run.trials[0],
          trace: {
            ...manifest.run.trials[0]!.trace,
            sha256: createHash("sha256").update(bytes).digest("hex"),
          },
        },
      ],
    },
  };
  await writeFile(join(directory, "results.json"), JSON.stringify(value));
  assert.deepStrictEqual(await readReportArtifactFiles(directory), [
    "results.json",
    "report.html",
    "traces/trial-1.json",
  ]);
  await writeFile(
    join(directory, "traces/trial-1.json"),
    JSON.stringify({ ...trace, steps: [] }),
  );
  await assert.rejects(readReportArtifactFiles(directory), /hash/);
});

test("combined reports verify the declared source evaluation and trace version", async () => {
  const sourceTrace = {
    ...trace,
    schema_version: "0.2.0",
    evaluation_id: "recovery",
    run_id: "eval-retry",
  };
  const value = {
    ...manifest,
    kind: "latest-combined-results",
    source_run_ids: ["eval-retry"],
    run: {
      ...manifest.run,
      run_id: "comparison-example",
      trials: [
        {
          ...manifest.run.trials[0],
          source_run_id: "eval-retry",
          source_evaluation_id: "recovery",
          trace: { ...manifest.run.trials[0]!.trace, schema_version: "0.2.0" },
        },
      ],
    },
  };
  const { directory } = await fixture(value);
  await writeFile(
    join(directory, "traces/trial-1.json"),
    JSON.stringify(sourceTrace),
  );
  assert.deepStrictEqual(await readReportArtifactFiles(directory), [
    "results.json",
    "report.html",
    "traces/trial-1.json",
  ]);
  for (const wrong of [
    { ...sourceTrace, evaluation_id: "example" },
    { ...sourceTrace, schema_version: "0.1.0" },
  ]) {
    await writeFile(
      join(directory, "traces/trial-1.json"),
      JSON.stringify(wrong),
    );
    await assert.rejects(readReportArtifactFiles(directory), /Trace identity/);
  }
  await writeFile(
    join(directory, "results.json"),
    JSON.stringify({ ...value, kind: undefined, source_run_ids: undefined }),
  );
  await assert.rejects(readReportArtifactFiles(directory), /Source mappings/);
});
