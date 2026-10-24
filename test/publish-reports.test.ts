import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";

const execute = promisify(execFile);
const publisher = fileURLToPath(
  new URL("../scripts/publish-reports.ts", import.meta.url),
);

for (const failUpload of [false, true]) {
  test(
    failUpload
      ? "upload failure preserves the catalog and prevents mirror cleanup"
      : "publisher uploads concurrently with exact bytes before catalog and cleanup",
    async () => {
      const root = await mkdtemp(join(tmpdir(), "report-publisher-"));
      const directory = join(root, "reports/evaluations/example");
      await mkdir(join(directory, "traces"), { recursive: true });
      await mkdir(join(root, "reports/comparisons"), { recursive: true });
      const expected = new Map<string, string>();
      const trials = Array.from({ length: 10 }, (_, index) => {
        const trial = {
          trial_id: `trial-${index}`,
          scenario_id: "scenario",
          trace: { status: "available", path: `traces/trial-${index}.json` },
        };
        expected.set(
          `evaluations/example/${trial.trace.path}`,
          JSON.stringify({
            schema_version: "0.1.0",
            evaluation_id: "example",
            run_id: "example-run",
            trial_id: trial.trial_id,
            scenario_id: trial.scenario_id,
          }),
        );
        return trial;
      });
      expected.set(
        "evaluations/example/report.html",
        "<title>Unchanged report</title>",
      );
      expected.set(
        "evaluations/example/results.json",
        JSON.stringify({
          schema_version: "0.1.0",
          evaluation_id: "example",
          report: "report.html",
          run: {
            run_id: "example-run",
            company: {
              id: "example",
              name: "Example",
              logo_url: "https://example.com/logo.svg",
              product: { id: "example", name: "Example" },
            },
            status: "completed",
            created_at: "2026-10-22T00:00:00Z",
            finished_at: "2026-10-22T00:01:00Z",
            interface: "cli",
            candidate: { kind: "cli", name: "example", version: "1.0.0" },
            summary: {
              passed: 10,
              failed: 0,
              unassessable: 0,
              errors: 0,
              not_graded: 0,
              total: 10,
              assessed: 10,
              pass_rate: 100,
              coverage: 100,
            },
            scenarios: [{ id: "scenario", task: "Inspect the example." }],
            trials,
          },
        }),
      );
      for (const [key, body] of expected)
        await writeFile(join(root, "reports", key), body);

      const uploaded = new Map<string, string>();
      const events: string[] = [];
      let active = 0;
      let maximumActive = 0;
      let attempted = 0;
      const server = createServer((request, response) => {
        const key = new URL(request.url!, "http://localhost").pathname.slice(
          "/bucket/".length,
        );
        const chunks: Buffer[] = [];
        request.on("data", (chunk: Buffer) => chunks.push(chunk));
        request.on("end", () => {
          if (request.method === "PUT") {
            attempted++;
            active++;
            maximumActive = Math.max(maximumActive, active);
            if (key === "evaluations/catalog.json") events.push("catalog");
            setTimeout(() => {
              active--;
              if (failUpload && key.endsWith("traces/trial-0.json")) {
                response.writeHead(500, { "Content-Type": "application/xml" });
                response.end("<Error><Code>InternalError</Code></Error>");
              } else {
                uploaded.set(key, Buffer.concat(chunks).toString());
                events.push(key);
                response.end();
              }
            }, 30);
          } else if (request.method === "GET") {
            events.push("list");
            response.setHeader("Content-Type", "application/xml");
            response.end(
              "<ListBucketResult><IsTruncated>false</IsTruncated><Contents><Key>evaluations/stale.json</Key></Contents></ListBucketResult>",
            );
          } else {
            events.push("delete");
            response.setHeader("Content-Type", "application/xml");
            response.end(
              "<DeleteResult><Deleted><Key>evaluations/stale.json</Key></Deleted></DeleteResult>",
            );
          }
        });
      });
      await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", resolve),
      );
      const address = server.address();
      assert(address && typeof address !== "string");
      try {
        const run = execute(
          process.execPath,
          ["--import", import.meta.resolve("tsx"), publisher],
          {
            cwd: root,
            timeout: 15_000,
            env: {
              ...process.env,
              AWS_ACCESS_KEY_ID: "local-test-access",
              AWS_SECRET_ACCESS_KEY: "local-test-secret",
              AWS_ENDPOINT_URL: `http://127.0.0.1:${address.port}`,
              AWS_REGION: "auto",
              AWS_MAX_ATTEMPTS: "1",
              R2_REPORTS_BUCKET: "bucket",
              R2_REPORTS_PREFIX: "evaluations",
              R2_REPORTS_FORCE_PATH_STYLE: "true",
            },
          },
        );
        if (failUpload) {
          await assert.rejects(run, /InternalError/);
          assert(
            !events.includes("catalog") &&
              !events.includes("list") &&
              !events.includes("delete"),
          );
          assert(attempted <= 8, "An upload failure must stop later batches");
        } else {
          await run;
          assert.deepStrictEqual(
            new Map([...uploaded].filter(([key]) => expected.has(key))),
            expected,
          );
          assert(
            maximumActive > 1 && maximumActive <= 8,
            "Uploads must overlap without exceeding eight requests",
          );
          assert.equal(events.indexOf("catalog"), expected.size);
          assert(
            events.indexOf("list") > events.indexOf("evaluations/catalog.json"),
          );
          assert(events.indexOf("delete") > events.indexOf("list"));
        }
      } finally {
        const closed = new Promise<void>((resolve) =>
          server.close(() => resolve()),
        );
        server.closeAllConnections();
        await closed;
        await rm(root, { recursive: true, force: true });
      }
    },
  );
}
