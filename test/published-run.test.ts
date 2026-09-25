import assert from "node:assert/strict";
import test from "node:test";

import { projectPublishedRun } from "../src/published-run.ts";

test("projects only public run fields from Intermesh JSON results", () => {
  const result = projectPublishedRun({
    evaluationName: "github-cli",
    configSha256: "a".repeat(64),
    intermeshVersion: "0.3.0",
    publishedAt: "2026-09-22T12:00:00.000Z",
    results: {
      data: {
        evaluation_id: "github-cli-workflows",
        runs: [
          {
            run_id: "eval-20260922-12345678",
            status: "completed",
            created_at: "2026-09-22T11:00:00.000Z",
            finished_at: "2026-09-22T11:03:00.000Z",
            interface: "cli",
            candidate: { kind: "go-package", name: "gh", version: "2.101.0" },
            summary: { pass_rate: 100, passed: 1, failed: 0, total: 1 },
            coding_agents: [
              {
                coding_agent: "codex",
                model: "gpt-5.6-sol",
                summary: { pass_rate: 100, passed: 1, failed: 0, total: 1 },
              },
            ],
            trials: [
              {
                trial: {
                  scenario_id: "repository-overview",
                  repetition: 1,
                  status: "completed",
                },
                coding_agent: { coding_agent: "codex", model: "gpt-5.6-sol" },
                result: "passed",
                scenario: { prompt: "Sensitive prompt text" },
                evidence: { harbor: { output: "Sensitive tool output" } },
              },
            ],
          },
        ],
      },
    },
  });

  assert.deepStrictEqual(result, {
    schema_version: "1.0.0",
    evaluation_name: "github-cli",
    evaluation_id: "github-cli-workflows",
    run_id: "eval-20260922-12345678",
    status: "completed",
    created_at: "2026-09-22T11:00:00.000Z",
    finished_at: "2026-09-22T11:03:00.000Z",
    published_at: "2026-09-22T12:00:00.000Z",
    intermesh_version: "0.3.0",
    config_sha256: "a".repeat(64),
    interface: "cli",
    candidate: { kind: "go-package", name: "gh", version: "2.101.0" },
    summary: { pass_rate: 100, passed: 1, failed: 0, total: 1 },
    coding_agents: [
      {
        coding_agent: "codex",
        model: "gpt-5.6-sol",
        summary: { pass_rate: 100, passed: 1, failed: 0, total: 1 },
      },
    ],
    trials: [
      {
        scenario_id: "repository-overview",
        coding_agent: "codex",
        model: "gpt-5.6-sol",
        repetition: 1,
        status: "completed",
        result: "passed",
      },
    ],
  });
});

test("rejects a results document with no selected run", () => {
  assert.throws(
    () =>
      projectPublishedRun({
        evaluationName: "github-cli",
        configSha256: "a".repeat(64),
        intermeshVersion: "0.3.0",
        publishedAt: "2026-09-22T12:00:00.000Z",
        results: { data: { evaluation_id: "github-cli-workflows", runs: [] } },
      }),
    /exactly one run/u,
  );
});

test("projects current Intermesh metadata without publishing it", () => {
  const result = projectPublishedRun({
    evaluationName: "metabase-mcp",
    configSha256: "b".repeat(64),
    intermeshVersion: "0.4.0",
    publishedAt: "2026-09-25T12:00:00.000Z",
    results: {
      data: {
        evaluation_id: "metabase-mcp-sample-database",
        runs: [
          {
            run_id: "eval-20260925-12345678",
            status: "completed",
            created_at: "2026-09-25T11:00:00.000Z",
            finished_at: "2026-09-25T11:03:00.000Z",
            interface: "mcp",
            candidate: { kind: "mcp-http", name: "metabase" },
            summary: {
              pass_rate: 20,
              passed: 6,
              failed: 24,
              total: 30,
              assessed: 30,
              coverage: 100,
            },
            coding_agents: [
              {
                coding_agent: "codex",
                model: "gpt-6-luna",
                runtime_descriptor: "managed-model",
                summary: {
                  pass_rate: 20,
                  passed: 6,
                  failed: 24,
                  total: 30,
                  assessed: 30,
                  coverage: 100,
                },
              },
            ],
            trials: [
              {
                trial: {
                  scenario_id: "discover-orders-table",
                  repetition: 1,
                  status: "completed",
                },
                coding_agent: {
                  coding_agent: "codex",
                  model: "gpt-6-luna",
                },
                result: "passed",
              },
            ],
          },
        ],
      },
    },
  });

  assert.deepStrictEqual(result.summary, {
    pass_rate: 20,
    passed: 6,
    failed: 24,
    total: 30,
  });
  assert.deepStrictEqual(result.coding_agents, [
    {
      coding_agent: "codex",
      model: "gpt-6-luna",
      summary: { pass_rate: 20, passed: 6, failed: 24, total: 30 },
    },
  ]);
  assert.deepStrictEqual(Object.keys(result).sort(), [
    "candidate",
    "coding_agents",
    "config_sha256",
    "created_at",
    "evaluation_id",
    "evaluation_name",
    "finished_at",
    "interface",
    "intermesh_version",
    "published_at",
    "run_id",
    "schema_version",
    "status",
    "summary",
    "trials",
  ]);
});
