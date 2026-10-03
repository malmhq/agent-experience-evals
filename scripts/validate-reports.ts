import { join } from "node:path";

import { validateReportArtifacts } from "../src/report-artifacts.ts";

const count = await validateReportArtifacts(
  join(process.cwd(), "reports", "evaluations"),
);
console.log(`Validated ${String(count)} original Intermesh report bundle(s).`);
