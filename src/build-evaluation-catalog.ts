import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  catalogReportSchema,
  evaluationCatalogSchema,
} from "./evaluation-catalog.schema.ts";

export const buildEvaluationCatalog = async (root: string) => {
  const entries = await readdir(root, { withFileTypes: true });
  const reports = [];
  for (const entry of entries
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))) {
    reports.push(
      catalogReportSchema.parse({
        key: `evaluations/${entry.name}/results.json`,
        results: JSON.parse(
          await readFile(join(root, entry.name, "results.json"), "utf8"),
        ),
      }),
    );
  }
  return evaluationCatalogSchema.parse({ schema_version: "1.0.0", reports });
};
