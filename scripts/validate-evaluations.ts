import { spawnSync } from "node:child_process";

import { listEvaluationNames } from "../src/evaluation-directories.ts";

const publishedCli = "@malmhq/intermesh-cli@0.1.0";
const configuredCli = process.env["INTERMESH_CLI"];
const cliCommand = configuredCli ?? "pnpm";
const cliPrefix = configuredCli
  ? []
  : ["dlx", "--package", publishedCli, "inter"];

const repositoryRoot = process.cwd();
const names = await listEvaluationNames(repositoryRoot);
if (names.length === 0) throw new Error("No Intermesh evaluations were found.");

for (const name of names) {
  const result = spawnSync(
    cliCommand,
    [
      ...cliPrefix,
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
  throw new Error(
    `Intermesh validation failed for evaluation "${name}".\n${output}`,
  );
}

console.log(
  `Validated ${String(names.length)} Intermesh evaluation configuration(s).`,
);
