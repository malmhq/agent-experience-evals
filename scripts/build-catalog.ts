import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildEvaluationCatalog } from "../src/build-evaluation-catalog.ts";

const root = join(process.cwd(), "reports", "evaluations");
const catalog = await buildEvaluationCatalog(root);
await writeFile(
  join(root, "catalog.json"),
  `${JSON.stringify(catalog, null, 2)}\n`,
);
console.log(`Generated catalog for ${catalog.reports.length} published runs.`);
