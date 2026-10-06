import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { buildEvaluationCatalog } from "../src/build-evaluation-catalog.ts";

const results = JSON.parse(
  await readFile(
    new URL("../reports/evaluations/catalog.json", import.meta.url),
    "utf8",
  ),
).reports[0].results;

test("creates deterministic compact entries without changing report evidence", async () => {
  const root = await mkdtemp(join(tmpdir(), "evaluation-catalog-"));
  try {
    const expected = [];
    for (const name of ["z-last", "a-first"]) {
      const directory = join(root, name);
      await mkdir(directory);
      const metadata = { ...results, run: { ...results.run, run_id: name } };
      const bytes = JSON.stringify({
        ...metadata,
        run: {
          ...metadata.run,
          trials: [{ evidence: "private-sized evidence" }],
          scenarios: [{}],
          coding_agents: [{}],
        },
      });
      await writeFile(join(directory, "results.json"), bytes);
      expected.push({
        key: `evaluations/${name}/results.json`,
        results: metadata,
      });
      await writeFile(join(directory, "report.html"), "Do not load HTML");
    }
    assert.deepStrictEqual(await buildEvaluationCatalog(root), {
      schema_version: "1.0.0",
      reports: expected.reverse(),
    });
    assert.equal(
      JSON.parse(await readFile(join(root, "a-first/results.json"), "utf8")).run
        .trials[0].evidence,
      "private-sized evidence",
    );
    await writeFile(
      join(root, "z-last/results.json"),
      JSON.stringify({
        ...results,
        run: { ...results.run, run_id: "a-first" },
      }),
    );
    await assert.rejects(buildEvaluationCatalog(root), /unique/);
    await writeFile(join(root, "z-last/results.json"), "{}");
    await assert.rejects(buildEvaluationCatalog(root));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
