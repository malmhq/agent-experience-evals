import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import { projectPublishedRun } from "../src/published-run.ts";

type Arguments = {
  evaluation: string;
  results: string;
  intermeshVersion: string;
};

const readArguments = (values: string[]): Arguments => {
  const parsed = new Map<string, string>();
  for (let index = 0; index < values.length; index += 2) {
    const key = values[index];
    const value = values[index + 1];
    if (!key || !value || !key.startsWith("--"))
      throw new Error(
        "Expected --evaluation, --results, and --intermesh-version.",
      );
    parsed.set(key, value);
  }
  const evaluation = parsed.get("--evaluation");
  const results = parsed.get("--results");
  const intermeshVersion = parsed.get("--intermesh-version");
  if (!evaluation || !results || !intermeshVersion)
    throw new Error(
      "Expected --evaluation, --results, and --intermesh-version.",
    );
  if (!/^[a-z0-9][a-z0-9-]*$/u.test(evaluation))
    throw new Error("Evaluation names must be lowercase kebab-case.");
  return { evaluation, results, intermeshVersion };
};

const arguments_ = readArguments(process.argv.slice(2));
const repositoryRoot = process.cwd();
const configPath = join(
  repositoryRoot,
  ".intermesh",
  "evaluations",
  arguments_.evaluation,
  "eval.json",
);
const config = await readFile(configPath);
const published = projectPublishedRun({
  evaluationName: arguments_.evaluation,
  configSha256: createHash("sha256").update(config).digest("hex"),
  intermeshVersion: arguments_.intermeshVersion,
  publishedAt: new Date().toISOString(),
  results: JSON.parse(
    await readFile(resolve(arguments_.results), "utf8"),
  ) as unknown,
});
const output = join(
  repositoryRoot,
  "published",
  "v1",
  "evaluations",
  arguments_.evaluation,
  "runs",
  published.run_id,
  "summary.json",
);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(published, null, 2)}\n`, {
  flag: "wx",
});
console.log(resolve(output));
