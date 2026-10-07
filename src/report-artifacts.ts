import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  reportManifestSchema,
  traceIdentitySchema,
} from "./report-artifacts.schema.ts";

export const readReportArtifactFiles = async (
  directory: string,
): Promise<string[]> => {
  const manifest = reportManifestSchema.parse(
    JSON.parse(await readFile(join(directory, "results.json"), "utf8")),
  );
  const files = ["results.json", manifest.report];
  const allowed = [...files];
  const scenarios = new Set(
    manifest.run.scenarios.map((scenario) => scenario.id),
  );
  if (scenarios.size !== manifest.run.scenarios.length)
    throw new Error("Duplicate scenario identity.");
  const trials = new Set(manifest.run.trials.map((trial) => trial.trial_id));
  if (
    trials.size !== manifest.run.trials.length ||
    manifest.run.trials.some((trial) => !scenarios.has(trial.scenario_id))
  )
    throw new Error("Trials must be unique and reference recorded scenarios.");
  const combined = manifest.kind === "latest-combined-results";
  if (
    combined &&
    (!manifest.source_run_ids?.length ||
      new Set(manifest.source_run_ids).size !==
        manifest.source_run_ids.length ||
      manifest.run.trials.some(
        (trial) =>
          !trial.source_run_id ||
          !manifest.source_run_ids?.includes(trial.source_run_id),
      ))
  )
    throw new Error("Combined reports must declare each trial's source run.");
  if (
    !combined &&
    (manifest.source_run_ids ||
      manifest.run.trials.some(
        (trial) =>
          trial.source_run_id ||
          trial.source_trial_id ||
          trial.source_evaluation_id,
      ))
  )
    throw new Error("Source mappings require a combined report identity.");
  const expectedTraces: string[] = [];
  for (const trial of manifest.run.trials) {
    if (trial.trace.status !== "available") continue;
    const filename = `${trial.trial_id}.json`;
    const path = `traces/${filename}`;
    if (
      basename(filename) !== filename ||
      filename.includes("\\") ||
      trial.trace.path !== path
    )
      throw new Error(
        "Trace path must name its trial JSON file within traces/.",
      );
    const traceBytes = await readFile(join(directory, path));
    if (
      trial.trace.sha256 &&
      createHash("sha256").update(traceBytes).digest("hex") !==
        trial.trace.sha256
    )
      throw new Error("Trace hash does not match its manifest reference.");
    const trace = traceIdentitySchema.parse(
      JSON.parse(traceBytes.toString("utf8")),
    );
    if (
      !isDeepStrictEqual(trace, {
        // Native trace and results schemas are versioned independently.
        schema_version: trial.trace.schema_version ?? trace.schema_version,
        evaluation_id: combined
          ? (trial.source_evaluation_id ?? manifest.evaluation_id)
          : manifest.evaluation_id,
        run_id: combined ? trial.source_run_id : manifest.run.run_id,
        trial_id: combined
          ? (trial.source_trial_id ?? trial.trial_id)
          : trial.trial_id,
        scenario_id: trial.scenario_id,
      })
    )
      throw new Error("Trace identity does not match its manifest trial.");
    expectedTraces.push(filename);
    files.push(path);
  }
  const entries = await readdir(directory, { withFileTypes: true });
  if (
    expectedTraces.length ||
    entries.some((entry) => entry.name === "traces")
  ) {
    allowed.push("traces");
    const traces = await readdir(join(directory, "traces"), {
      withFileTypes: true,
    });
    if (
      traces.some((entry) => !entry.isFile()) ||
      !isDeepStrictEqual(
        traces.map((entry) => entry.name).sort(),
        expectedTraces.sort(),
      )
    )
      throw new Error("Unexpected artifact in traces/.");
  }
  if (
    !isDeepStrictEqual(
      entries.map((entry) => entry.name).sort(),
      allowed.sort(),
    ) ||
    entries.some((entry) =>
      entry.name === "traces" ? !entry.isDirectory() : !entry.isFile(),
    )
  )
    throw new Error("Unexpected artifact in report bundle.");
  await Promise.all(files.map((file) => readFile(join(directory, file))));
  return files;
};

export const validateReportArtifacts = async (
  root: string,
): Promise<number> => {
  const entries = await readdir(root, { withFileTypes: true }).catch(
    (error) => {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    },
  );
  const reportDirectories = entries.filter((entry) => entry.isDirectory());

  const runs = new Set<string>();
  for (const entry of reportDirectories) {
    const directory = join(root, entry.name);
    await readReportArtifactFiles(directory);
    const manifest = reportManifestSchema.parse(
      JSON.parse(await readFile(join(directory, "results.json"), "utf8")),
    );
    if (runs.has(manifest.run.run_id))
      throw new Error("Duplicate run identity.");
    runs.add(manifest.run.run_id);
  }

  return reportDirectories.length;
};

export const readComparisonArtifactFiles = async (
  root: string,
): Promise<string[]> => {
  const directories = await readdir(root, { withFileTypes: true });
  const allowed = new Set([
    "results.html",
    "results.json",
    "model-costs.json",
    "api-costs.json",
    "costs.csv",
  ]);
  const files: string[] = [];
  for (const directory of directories) {
    if (!directory.isDirectory())
      throw new Error("Comparisons must be stored in named directories.");
    const entries = await readdir(join(root, directory.name), {
      withFileTypes: true,
    });
    if (
      entries.some((entry) => !entry.isFile() || !allowed.has(entry.name)) ||
      !["results.html", "results.json"].every((name) =>
        entries.some((entry) => entry.name === name),
      )
    )
      throw new Error("Unexpected or missing artifact in comparison bundle.");
    for (const entry of entries) {
      const path = `${directory.name}/${entry.name}`;
      const bytes = await readFile(join(root, path));
      if (entry.name.endsWith(".json")) JSON.parse(bytes.toString("utf8"));
      files.push(path);
    }
  }
  return files;
};
