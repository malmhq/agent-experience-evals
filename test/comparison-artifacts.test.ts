import assert from "node:assert/strict";
import { mkdtemp, mkdir, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { readComparisonArtifactFiles } from "../src/report-artifacts.ts";

const fixture = async () => {
  const root = await mkdtemp(join(tmpdir(), "comparison-artifacts-"));
  const directory = join(root, "search-example");
  await mkdir(directory);
  await writeFile(join(directory, "results.html"), "<title>Comparison</title>");
  await writeFile(join(directory, "results.json"), "{}");
  return { root, directory };
};

test("collects the report pair and optional public cost artifacts", async () => {
  const { root, directory } = await fixture();
  assert.deepStrictEqual(await readComparisonArtifactFiles(root), [
    "search-example/results.html",
    "search-example/results.json",
  ]);
  await writeFile(join(directory, "api-costs.json"), "{}");
  await writeFile(join(directory, "model-costs.json"), "{}");
  await writeFile(join(directory, "costs.csv"), "provider,cost\nExample,1\n");
  assert.deepStrictEqual((await readComparisonArtifactFiles(root)).sort(), [
    "search-example/api-costs.json",
    "search-example/costs.csv",
    "search-example/model-costs.json",
    "search-example/results.html",
    "search-example/results.json",
  ]);
});

test("rejects private files, nested directories and symlinked artifacts", async () => {
  for (const type of ["private", "nested", "symlink"]) {
    const { root, directory } = await fixture();
    if (type === "private")
      await writeFile(join(directory, "logs.jsonl"), "{}");
    if (type === "nested") await mkdir(join(directory, "evidence"));
    if (type === "symlink")
      await symlink(
        join(directory, "results.json"),
        join(directory, "api-costs.json"),
      );
    await assert.rejects(readComparisonArtifactFiles(root), /Unexpected/);
  }
});

test("rejects loose files, missing report pairs and malformed supporting JSON", async () => {
  const root = await mkdtemp(join(tmpdir(), "comparison-incomplete-"));
  await mkdir(join(root, "incomplete"));
  await writeFile(join(root, "incomplete/results.json"), "{}");
  await assert.rejects(readComparisonArtifactFiles(root), /missing/);
  const valid = await fixture();
  await writeFile(join(valid.directory, "api-costs.json"), "invalid JSON");
  await assert.rejects(readComparisonArtifactFiles(valid.root), SyntaxError);
  const loose = await mkdtemp(join(tmpdir(), "comparison-loose-"));
  await writeFile(join(loose, "private.txt"), "private");
  await assert.rejects(readComparisonArtifactFiles(loose), /named directories/);
});
