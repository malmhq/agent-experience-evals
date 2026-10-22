import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  evaluationRoot,
  listEvaluationNames,
} from "../src/evaluation-directories.ts";

const repositoryRoot = process.cwd();
const names: string[] = [];
for (const name of await listEvaluationNames(repositoryRoot)) {
  // Local Intermesh state (for example an ignored .env) can leave folders
  // without a configuration; those are not evaluations.
  if (existsSync(join(evaluationRoot(repositoryRoot), name, "eval.json"))) {
    names.push(name);
  } else {
    console.warn(`Skipped "${name}": no eval.json.`);
  }
}
if (names.length === 0) throw new Error("No Intermesh evaluations were found.");

for (const name of names) {
  const result = spawnSync(
    "pnpm",
    [
      "exec",
      "inter",
      "--json",
      "--project-dir",
      repositoryRoot,
      "eval",
      "setup",
      name,
      "--check-only",
    ],
    { encoding: "utf8", stdio: "pipe" },
  );
  if (result.status === 0) continue;
  const output = [result.stdout, result.stderr]
    .filter(Boolean)
    .join("\n")
    .trim();
  throw new Error(`Intermesh rejected evaluation "${name}".\n${output}`);
}

console.log(
  `Validated ${String(names.length)} Intermesh evaluation configuration(s).`,
);
