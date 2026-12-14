import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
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

// New evaluations are Malm configurations under malm/evaluations/<name>/.
const malmRoot = join(repositoryRoot, "malm", "evaluations");
const malmNames = existsSync(malmRoot)
  ? readdirSync(malmRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .toSorted((left, right) => left.localeCompare(right))
  : [];

for (const name of malmNames) {
  const config = join(malmRoot, name, "eval.json");
  if (!existsSync(config))
    throw new Error(`Malm evaluation "${name}" has no eval.json.`);
  // shortcut: Malm 0.2.2 has no offline check, but it validates the local
  // schema before signing in. An origin with no saved sign-in stops it right
  // after that check, so NOT_SIGNED_IN means the schema passed and nothing was
  // uploaded. Switch to a real check command when Malm ships one. MALM_*
  // variables are dropped so an API key in the environment cannot sign in.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("MALM_")),
  );
  const result = spawnSync(
    "pnpm",
    [
      "exec",
      "malm",
      "--json",
      "--api-origin",
      "https://schema-check.invalid",
      "eval",
      "setup",
      "--config",
      config,
    ],
    { encoding: "utf8", env, stdio: "pipe" },
  );
  if (result.stdout.includes('"code":"NOT_SIGNED_IN"')) continue;
  const output = [result.stdout, result.stderr]
    .filter(Boolean)
    .join("\n")
    .trim();
  throw new Error(`Malm rejected evaluation "${name}".\n${output}`);
}

console.log(
  `Validated ${String(malmNames.length)} Malm evaluation configuration(s).`,
);
