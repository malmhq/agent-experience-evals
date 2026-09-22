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
