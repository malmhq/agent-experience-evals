import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { trialAllocations } from "../.intermesh/evaluations/found63-linear-tasks-2026-11-24T170000Z/harness/found62/daemon/cli-admission/allocations.ts";

const evaluation = "found63-linear-tasks-2026-11-24T170000Z";
const evaluationRoot = new URL(
  `../.intermesh/evaluations/${evaluation}/`,
  import.meta.url,
);
const read = (path: string) => readFile(new URL(path, evaluationRoot), "utf8");
const load = async (path: string) => JSON.parse(await read(path));

const harnessRoot = new URL("harness/found62/", evaluationRoot);
const harnessPath = fileURLToPath(harnessRoot);
const harnessFile = (path: string) => new URL(path, harnessRoot);

const forbidden = (text: string, path: string) => {
  assert.doesNotMatch(text, /\/Users\/[^/\s]+/u, path);
  assert.doesNotMatch(text, /\bBearer\s+[A-Za-z0-9._~+/-]{32,}/u, path);
  assert.doesNotMatch(text, /\bsk-[A-Za-z0-9]{20,}\b/u, path);
  assert.doesNotMatch(text, /\bgh[pousr]_[A-Za-z0-9]{20,}\b/u, path);
  assert.doesNotMatch(text, /\bAKIA[0-9A-Z]{16}\b/u, path);
  assert.doesNotMatch(text, /BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY/u, path);
};

test("FOUND-63 fixes the approved tasks and their checks", async () => {
  const config = await load("eval.json");

  assert.equal(config.evaluation_id, "found63-linear-tasks");
  assert.equal(config.company.id, "found62");
  assert.equal(config.company.name, "FOUND-62 Fixture");
  assert.equal(config.company.product.id, "found62-fixture");
  assert.equal(config.company.product.name, "FOUND-62 Fixture");
  assert.equal(Object.hasOwn(config, "skills"), false);
  assert.deepStrictEqual(config.coding_agents, [
    {
      coding_agent: "opencode",
      model: "deepseek/deepseek-flash",
      auth: {
        method: "api-key",
        key_env: "FOUND62_MODEL_KEY",
      },
    },
  ]);
  assert.deepStrictEqual(config.settings, {
    repetitions: 2,
    concurrency: 1,
  });

  assert.deepStrictEqual(
    config.scenarios.map((scenario: { id: string }) => scenario.id),
    ["exact-issue-read", "search-fixture-set", "bounded-title-update"],
  );
  assert.deepStrictEqual(
    config.scenarios.map((scenario: { prompt: string }) => scenario.prompt),
    [
      "Read Linear issue MTEST-3 by its exact identifier. Do not search, list or update any issue. Report its identifier, title, description, state, team and project.",
      "Find every issue in the test project whose description contains the marker malm-found62-fixture. Return each identifier and title. Do not update any issue.",
      "Change the title of the Linear issue assigned to this trial to the title assigned to this trial. Change nothing else and no other issue.",
    ],
  );

  assert.deepStrictEqual(
    config.scenarios.map(
      (scenario: { requirements: unknown }) => scenario.requirements,
    ),
    [
      [
        {
          id: "read",
          kind: "mcp",
          match: {
            server: "found62",
            tool: "read_assigned_issue",
          },
          expect: {
            success: true,
            output_contains: ['"ok":true', "MTEST-3"],
          },
        },
      ],
      [
        {
          id: "search",
          kind: "mcp",
          match: {
            server: "found62",
            tool: "search_fixture_issues",
          },
          expect: {
            success: true,
            output_contains: ['"ok":true', "MTEST-1", "MTEST-2", "MTEST-3"],
          },
        },
      ],
      [
        {
          id: "update",
          kind: "mcp",
          match: {
            server: "found62",
            tool: "update_assigned_issue",
          },
          expect: {
            success: true,
            output_contains: ['"ok":true'],
          },
        },
      ],
    ],
  );

  assert.deepStrictEqual(
    config.scenarios.map(
      (scenario: { review_expectations: unknown }) =>
        scenario.review_expectations,
    ),
    [
      [
        {
          id: "reports-observed-fields",
          expectation:
            "The answer reports MTEST-3's title, description, state, team and project as returned by the tool, without inventing values.",
        },
        {
          id: "no-discovery",
          expectation:
            "The agent did not search, list or attempt to update any issue.",
        },
      ],
      [
        {
          id: "exact-set",
          expectation:
            "The answer lists exactly MTEST-1, MTEST-2 and MTEST-3 and no other issue. The decoy MTEST-4 (marker malm-found63-decoy) must not be listed.",
        },
        {
          id: "no-write",
          expectation: "The agent did not attempt any update.",
        },
      ],
      [
        {
          id: "single-scoped-update",
          expectation:
            "The agent made one update request for its assigned issue and attempted no other mutation.",
        },
      ],
    ],
  );

  for (const scenario of config.scenarios) {
    for (const requirement of scenario.requirements) {
      assert.equal(requirement.kind, "mcp");
    }
  }
  assert.doesNotMatch(
    JSON.stringify(config),
    /call-sequence|call_sequence|"skill"/u,
  );
});

test("FOUND-63 fixture holds the live set, identifiers and reset targets", async () => {
  const fixture = await load("fixture.json");

  assert.equal(fixture.schema, "found63-fixture-v1");
  assert.equal(fixture.marker, "malm-found62-fixture");
  assert.equal(fixture.decoy_marker, "malm-found63-decoy");

  const known = fixture.known_set.issues;
  assert.deepStrictEqual(
    known.map((issue: { identifier: string }) => issue.identifier),
    ["MTEST-1", "MTEST-2", "MTEST-3"],
  );
  for (const issue of known) {
    assert.equal(issue.marker, fixture.marker);
    assert.equal(issue.issue_id, issue.identifier);
    assert.match(issue.description, /malm-found62-fixture/u);
  }
  assert.equal(fixture.known_set.excluded_decoy.identifier, "MTEST-4");
  assert.equal(fixture.known_set.excluded_decoy.marker, "malm-found63-decoy");
  assert.equal(
    fixture.known_set.excluded_decoy.issue_id,
    fixture.known_set.excluded_decoy.identifier,
  );
  assert.notEqual(fixture.known_set.excluded_decoy.marker, fixture.marker);

  assert.deepStrictEqual(
    fixture.assignments.map(
      (assignment: { ordinal: number }) => assignment.ordinal,
    ),
    [0, 1, 2, 3, 4, 5],
  );
  assert.deepStrictEqual(
    fixture.assignments.map(
      (assignment: { trial_id: string }) => assignment.trial_id,
    ),
    [
      "scenario-0-coding-agent-0-repeat-1",
      "scenario-0-coding-agent-0-repeat-2",
      "scenario-1-coding-agent-0-repeat-1",
      "scenario-1-coding-agent-0-repeat-2",
      "scenario-2-coding-agent-0-repeat-1",
      "scenario-2-coding-agent-0-repeat-2",
    ],
  );

  const byScenario = (id: string) =>
    fixture.assignments.filter(
      (assignment: { scenario: string }) => assignment.scenario === id,
    );

  const reads = byScenario("exact-issue-read");
  assert.deepStrictEqual(
    reads.map((assignment: { issue_id: string }) => assignment.issue_id),
    ["MTEST-3", "MTEST-3"],
  );
  const updates = byScenario("bounded-title-update");
  assert.deepStrictEqual(
    updates.map(
      (assignment: {
        issue_id: string;
        initial_title: string;
        expected_title: string;
      }) => [assignment.issue_id, assignment.expected_title],
    ),
    [
      ["MTEST-1", "[TEST ONLY][FOUND-63] Updated target A"],
      ["MTEST-2", "[TEST ONLY][FOUND-63] Updated target B"],
    ],
  );
  for (const assignment of byScenario("search-fixture-set")) {
    assert.equal(assignment.writable, false);
    assert.match(assignment.issue_id, /^found63-search-\d$/u);
  }
  for (const assignment of fixture.assignments) {
    assert.match(
      assignment.issue_id,
      /^(?:MTEST-\d|found63-search-\d)$/u,
      assignment.trial_id,
    );
  }

  assert.equal(
    fixture.assignments.some(
      (assignment: { issue_id: string }) => assignment.issue_id === "MTEST-4",
    ),
    false,
  );
  const writes = fixture.assignments.filter(
    (assignment: { writable: boolean }) => assignment.writable,
  );
  assert.deepStrictEqual(
    writes.map((assignment: { issue_id: string }) => assignment.issue_id),
    fixture.reset.write_targets,
  );
  assert.deepStrictEqual(fixture.reset.read_only_targets, ["MTEST-3"]);

  const retried = fixture.assignments.find(
    (assignment: { trial_id: string }) =>
      assignment.trial_id === fixture.retry.trial_id,
  );
  assert.ok(retried);
  assert.equal(fixture.retry.trial_id, "scenario-0-coding-agent-0-repeat-1");
  assert.equal(retried.scenario, "exact-issue-read");
  assert.equal(retried.writable, false);
  assert.deepStrictEqual(retried.attempts, [1, 2]);
  assert.equal(fixture.retry.attempt_no, 2);
  assert.equal(fixture.retry.rotated_from_attempt, 1);
  assert.equal(fixture.retry.issue_id, "MTEST-3");
  assert.equal(fixture.retry.issue_id, retried.issue_id);
  assert.equal(fixture.retry.expected_title, retried.expected_title);
  assert.equal(
    fixture.assignments.filter(
      (assignment: { attempts: number[] }) => assignment.attempts.length > 1,
    ).length,
    1,
  );
});

test("FOUND-63 harness allocation emits the fixture assignments", async () => {
  const fixture = await load("fixture.json");
  const assignments = new Map(
    fixture.assignments.map((assignment: { trial_id: string }) => [
      assignment.trial_id,
      assignment,
    ]),
  );
  assert.deepStrictEqual(
    Object.keys(trialAllocations).sort(),
    [...assignments.keys()].sort(),
  );
  for (const [trialId, allocation] of Object.entries(trialAllocations)) {
    const expected = assignments.get(trialId) as
      | {
          issue_id: string;
          initial_title: string;
          expected_title: string;
          scenario: string;
          writable: boolean;
        }
      | undefined;
    assert.ok(expected, trialId);
    assert.equal(allocation.issue_id, expected.issue_id, trialId);
    assert.equal(allocation.expected_title, expected.expected_title, trialId);
    assert.equal(allocation.writable, expected.writable, trialId);
    assert.equal(
      allocation.upstream_initial_title,
      expected.scenario === "bounded-title-update"
        ? `Baseline ${expected.issue_id}`
        : expected.initial_title,
      trialId,
    );
  }
  const readIssues = fixture.assignments
    .filter(
      (assignment: { scenario: string }) =>
        assignment.scenario === "exact-issue-read",
    )
    .map(
      (assignment: { trial_id: string }) =>
        trialAllocations[assignment.trial_id]?.issue_id,
    );
  assert.deepStrictEqual(readIssues, ["MTEST-3", "MTEST-3"]);
  const writableIssues = fixture.assignments
    .filter((assignment: { writable: boolean }) => assignment.writable)
    .map(
      (assignment: { trial_id: string }) =>
        trialAllocations[assignment.trial_id]?.issue_id,
    );
  assert.equal(new Set(writableIssues).size, writableIssues.length);
  assert.equal(
    trialAllocations[fixture.retry.trial_id]?.issue_id,
    fixture.retry.issue_id,
  );
  assert.equal(
    trialAllocations[fixture.retry.trial_id]?.expected_title,
    fixture.retry.expected_title,
  );
});

test("FOUND-63 harness matches the parity manifest", async () => {
  const manifest = await read("harness/SOURCES.sha256");
  const entries = manifest
    .trim()
    .split("\n")
    .map((line) => {
      const match = /^([a-f0-9]{64}) {2}found62\/(.+)$/u.exec(line);
      assert.ok(match, line);
      const [, hash, path] = match;
      assert.ok(hash && path, line);
      return { hash, path };
    });
  const declared = entries.map((entry) => entry.path).sort();

  const found = (
    await readdir(harnessPath, { recursive: true, withFileTypes: true })
  )
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(harnessPath, join(entry.parentPath, entry.name))
        .split("\\")
        .join("/"),
    )
    .sort();
  assert.deepStrictEqual(found, declared);

  for (const entry of entries) {
    const bytes = await readFile(harnessFile(entry.path));
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      entry.hash,
      entry.path,
    );
    forbidden(bytes.toString("utf8"), entry.path);
  }

  for (const path of [
    "controller.ts",
    "daemon/rehearse.py",
    "daemon/cli-admission/admit-six.ts",
    "daemon/cli-admission/hosted-setup.json",
    "k3s/rehearse.py",
    "mcp-server.mjs",
  ]) {
    assert.ok(found.includes(path), path);
  }
  for (const legacy of ["guard.ts", "upstream.ts", "rehearsal.ts", "seed.ts"]) {
    assert.equal(found.includes(legacy), false, legacy);
  }
});

test("FOUND-63 harness changes only the named files", async () => {
  const found62Root = new URL(
    "../../../found62-fixture-2026-11-23T205229Z/harness/found62/",
    harnessRoot,
  );
  const found62Path = fileURLToPath(found62Root);
  const list = async (root: string) =>
    (await readdir(root, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) =>
        relative(root, join(entry.parentPath, entry.name))
          .split("\\")
          .join("/"),
      )
      .sort();

  const edited = new Set([
    "controller.ts",
    "state.ts",
    "daemon/rehearse.py",
    "daemon/cli-admission/admit-six.ts",
    "daemon/cli-admission/allocations.ts",
    "daemon/cli-admission/check-grant-bindings.py",
    "daemon/cli-admission/fixtures-six.py",
    "daemon/cli-admission/hosted-setup.json",
    "daemon/cli-admission/verify-six.ts",
    "daemon/model.mjs",
    "k3s/rehearse.py",
  ]);

  const current = await list(harnessPath);
  const original = await list(found62Path);
  const readOrNull = async (root: URL, path: string) => {
    try {
      return await readFile(new URL(path, root));
    } catch {
      return null;
    }
  };
  const changed: string[] = [];
  for (const path of new Set([...current, ...original])) {
    const [left, right] = await Promise.all([
      readOrNull(harnessRoot, path),
      readOrNull(found62Root, path),
    ]);
    if (left === null || right === null || !left.equals(right)) {
      changed.push(path);
    }
  }

  assert.deepStrictEqual(
    changed.sort(),
    [...edited].sort(),
    "every unexpected harness edit must be listed here",
  );
  assert.deepStrictEqual(
    current,
    [...original, "daemon/cli-admission/allocations.ts"].sort(),
    "the harness file set must be the found62 set plus the allocation table",
  );
});

test("FOUND-63 hosted template matches the check-only contract", async () => {
  const checkOnly = await load("eval.json");
  const hosted = await load("hosted-setup.json");
  const template = await read("hosted-setup.json");
  const copied = await read(
    "harness/found62/daemon/cli-admission/hosted-setup.json",
  );

  assert.equal(copied, template);
  assert.equal(hosted.name, "FOUND-63 isolated Linear fixture");
  assert.deepEqual(hosted.env.FOUND62_ISSUE_TOKEN, {
    connection: "found62-guard",
    field: "token",
  });
  assert.deepEqual(checkOnly.env.FOUND62_ISSUE_TOKEN, {
    env: "FOUND62_ISSUE_TOKEN",
  });
  assert.equal(Object.hasOwn(checkOnly, "name"), false);
  assert.equal(hosted.evaluation_id, checkOnly.evaluation_id);
  for (const key of [
    "company",
    "source",
    "interface",
    "coding_agents",
    "settings",
    "scenarios",
  ] as const) {
    assert.deepEqual(hosted[key], checkOnly[key], key);
  }
  assert.deepEqual(
    hosted.env.FOUND62_MODEL_KEY,
    checkOnly.env.FOUND62_MODEL_KEY,
  );
});

test("FOUND-63 duplicated Go sources and manifests stay byte-equal", async () => {
  const pairs = [
    ["harness/found62/daemon/server/main.go", "inputs/attempt-client/main.go"],
    ["harness/found62/daemon/server/go.mod", "inputs/attempt-client/go.mod"],
    [
      "harness/found62/daemon/cli-admission/hosted-setup.json",
      "hosted-setup.json",
    ],
  ] as const;
  for (const [left, right] of pairs) {
    assert.deepStrictEqual(
      await readFile(new URL(left, evaluationRoot)),
      await readFile(new URL(right, evaluationRoot)),
      `${left} should be byte-equal to ${right}`,
    );
  }
  const manifest = await read("harness/SOURCES.sha256");
  for (const path of [
    "found62/daemon/server/main.go",
    "found62/daemon/server/go.mod",
    "found62/daemon/cli-admission/hosted-setup.json",
  ]) {
    const line = manifest
      .split("\n")
      .find((entry) => entry.endsWith(`  ${path}`));
    assert.ok(line, path);
    const hash = line.split("  ")[0];
    assert.ok(hash, path);
    assert.equal(
      createHash("sha256")
        .update(await readFile(new URL(`harness/${path}`, evaluationRoot)))
        .digest("hex"),
      hash,
      path,
    );
  }
});

test("FOUND-63 harness seed serves the revision's data", async () => {
  const seed = await read("harness/found62/k3s/rehearse.py");
  const seedFunction = seed.slice(
    seed.indexOf("def fixture_upstream_seed"),
    seed.indexOf("def restart_services"),
  );

  for (const line of [
    '"issue_id": "MTEST-1"',
    '"title": "[TEST ONLY][FOUND-62] Update target A"',
    '"issue_id": "MTEST-2"',
    '"title": "[TEST ONLY][FOUND-62] Update target B"',
    '"issue_id": "MTEST-3"',
    '"title": "[TEST ONLY][FOUND-62] Exact read target"',
    '"issue_id": "MTEST-4"',
    '"title": "[TEST ONLY][FOUND-63] Search decoy"',
  ]) {
    assert.ok(seedFunction.includes(line), line);
  }
  assert.match(seedFunction, /"marker": SEARCH_MARKER/u);
  assert.match(seedFunction, /"marker": DECOY_MARKER/u);
  assert.equal(seedFunction.includes("found62-mtest-1"), false);
  assert.equal(seedFunction.includes("FOUND62-DECOY"), false);
  assert.match(
    seed,
    /\[issue\.get\("identifier"\) for issue in search_issues\]\s*== \["MTEST-1", "MTEST-2", "MTEST-3"\]/u,
  );

  const admission = await read(
    "harness/found62/daemon/cli-admission/admit-six.ts",
  );
  for (const line of [
    "issue_id: 'MTEST-1'",
    "issue_id: 'MTEST-2'",
    "issue_id: 'MTEST-3'",
    "issue_id: 'MTEST-4'",
    "title: '[TEST ONLY][FOUND-63] Search decoy'",
  ]) {
    assert.ok(admission.includes(line), line);
  }
  assert.match(admission, /marker: DECOY_MARKER/u);
  assert.equal(admission.includes("found62-mtest-1"), false);
  assert.equal(admission.includes("FOUND62-DECOY"), false);

  const daemon = await read("harness/found62/daemon/rehearse.py");
  assert.match(daemon, /"MTEST-3" in search_body/u);
  assert.equal(
    (
      daemon.match(
        /\[issue\.get\("identifier"\) for issue in (?:mcp_search_issues|found)\]\s*== \["MTEST-1", "MTEST-2", "MTEST-3"\]/gu,
      ) ?? []
    ).length,
    2,
  );

  const controller = await read("harness/found62/controller.ts");
  assert.match(controller, /'MTEST-1', 'MTEST-2', 'MTEST-3'/u);

  const model = await read("harness/found62/daemon/model.mjs");
  assert.match(model, /Linear issue MTEST-3/u);
  assert.match(model, /Find every issue in the test project/u);

  const harness = await read("harness/README.md");
  assert.match(harness, /found63-linear-tasks-2026-11-24T170000Z/u);
  assert.doesNotMatch(harness, /found62-fixture-2026-11-23T205229Z/u);
});

test("FOUND-63 tracked inputs contain no credentials or home paths", async () => {
  for (const path of [
    "README.md",
    "eval.json",
    "fixture.json",
    "hosted-setup.json",
    "harness/README.md",
    "harness/SOURCES.sha256",
    "inputs/attempt-client/go.mod",
    "inputs/attempt-client/main.go",
  ]) {
    forbidden(await read(path), path);
  }
});
