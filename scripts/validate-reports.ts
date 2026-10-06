import { join } from "node:path";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildEvaluationCatalog } from "../src/build-evaluation-catalog.ts";
import { evaluationCatalogSchema } from "../src/evaluation-catalog.schema.ts";

import { validateReportArtifacts } from "../src/report-artifacts.ts";

const root = join(process.cwd(), "reports", "evaluations");
const count = await validateReportArtifacts(root);
const catalog = evaluationCatalogSchema.parse(
  JSON.parse(await readFile(join(root, "catalog.json"), "utf8")),
);
assert.deepStrictEqual(
  catalog,
  await buildEvaluationCatalog(root),
  "Regenerate the catalog with pnpm reports:catalog.",
);
console.log(`Validated ${String(count)} public Intermesh report bundle(s).`);
