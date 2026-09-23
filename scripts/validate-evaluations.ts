import { spawnSync } from "node:child_process";

import { listEvaluationNames } from "../src/evaluation-directories.ts";

const repositoryRoot = process.cwd();
const names = await listEvaluationNames(repositoryRoot);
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
