import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

const runDockerSmoke = process.env.RUN_DOCKER_TESTS === "1";

test(
  "local Metabase MCP smoke exercises the built-in Sample Database",
  { skip: !runDockerSmoke },
  () => {
    const result = spawnSync("bash", ["scripts/smoke-metabase-mcp.sh"], {
      cwd: process.cwd(),
      encoding: "utf8",
      timeout: 120_000,
    });

    assert.equal(
      result.status,
      0,
      [result.stdout, result.stderr].filter(Boolean).join("\n"),
    );
    assert.match(result.stdout, /search: passed/u);
    assert.match(result.stdout, /read_resource: passed/u);
    assert.match(result.stdout, /execute_question: passed/u);
  },
);
