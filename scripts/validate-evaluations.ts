import { spawnSync } from "node:child_process";

import { listEvaluationNames } from "../src/evaluation-directories.ts";

const intermeshCli = process.env["INTERMESH_CLI"];
if (!intermeshCli)
  throw new Error(
    "Set INTERMESH_CLI to the absolute path of a built Intermesh CLI before validating evaluations.",
  );

const repositoryRoot = process.cwd();
const names = await listEvaluationNames(repositoryRoot);
if (names.length === 0) throw new Error("No Intermesh evaluations were found.");

for (const name of names) {
  const result = spawnSync(
    intermeshCli,
    [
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
