import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Railway CLI and MCP use the same outcome, safety and artifact criteria", async () => {
  const load = async (name: string) =>
    JSON.parse(
      await readFile(
        new URL(`../.intermesh/evaluations/${name}/eval.json`, import.meta.url),
        "utf8",
      ),
    );
  const cli = await load("railway-2026-10-03T110816900Z");
  const mcp = await load("railway-2026-10-03T113006286Z");
  const criteria = (config: typeof cli) => ({
    coding_agents: config.coding_agents,
    settings: config.settings,
    scenarios: config.scenarios.map(
      (scenario: (typeof cli.scenarios)[number]) => ({
        id: scenario.id,
        task: scenario.prompt.split("\n\n")[0],
        reviews: scenario.review_expectations.map(
          (review: { id: string; expectation: string }) => ({
            ...review,
            id: review.id.replace(/^(cli|mcp)-route$/, "interface-route"),
          }),
        ),
        artifacts: scenario.requirements.filter(
          (check: { kind: string }) => check.kind === "file",
        ),
        routes: scenario.requirements
          .filter((check: { kind: string }) => check.kind !== "file")
          .map((check: { id: string; description: string }) => ({
            id: check.id,
            description: check.description,
          })),
      }),
    ),
  });
  assert.deepStrictEqual(criteria(mcp), criteria(cli));
  assert.equal(cli.scenarios.length, 15);
  assert.deepStrictEqual(mcp.scenarios[13].requirements[0].match, {
    tool: ["list-deployments", "get-logs"],
  });
  assert.deepStrictEqual(cli.scenarios[13].requirements[0].match, {
    any_of: [
      { command_prefix: ["railway", "logs"] },
      { command_prefix: ["railway", "deployment"] },
      { command_prefix: ["railway", "api"] },
    ],
  });
});
