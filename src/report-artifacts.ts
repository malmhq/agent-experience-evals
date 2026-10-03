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
  const files = ["results.json"];
  const allowed = ["results.json"];
  if (manifest.schema_version === "1.0.0") {
    files.push("results.html");
    allowed.push("results.html");
  } else {
    if (manifest.run.run_id !== basename(directory))
      throw new Error("Run identity does not match its bundle directory.");
    files.push(manifest.report);
    allowed.push(manifest.report, "traces");
    const trialIds = new Set(
      manifest.run.trials.map((trial) => trial.trial_id),
    );
    if (trialIds.size !== manifest.run.trials.length)
      throw new Error("Duplicate trial identity.");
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
      const trace = traceIdentitySchema.parse(
        JSON.parse(await readFile(join(directory, path), "utf8")),
      );
      if (
        !isDeepStrictEqual(trace, {
          evaluation_id: manifest.evaluation_id,
          run_id: manifest.run.run_id,
          trial_id: trial.trial_id,
          scenario_id: trial.scenario_id,
        })
      )
        throw new Error("Trace identity does not match its manifest trial.");
      expectedTraces.push(filename);
      files.push(path);
    }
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
  const entries = await readdir(directory, { withFileTypes: true });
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

  await Promise.all(
    reportDirectories.map(async (entry) => {
      const directory = join(root, entry.name);
      await readReportArtifactFiles(directory);
    }),
  );

  return reportDirectories.length;
};
