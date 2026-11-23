import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const evaluation = "found62-fixture-2026-11-23T205229Z";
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

test("FOUND-62 fixture allocates one distinct synthetic target per trial", async () => {
  const config = await load("eval.json");
  const fixture = await load("fixture.json");

  assert.deepStrictEqual(
    config.scenarios.map((scenario: { id: string }) => scenario.id),
    ["exact-issue-read", "search-fixture-set", "bounded-title-update"],
  );
  assert.equal(config.coding_agents.length, 1);
  assert.equal(config.coding_agents[0].coding_agent, "opencode");
  assert.equal(config.coding_agents[0].model, "deepseek/deepseek-flash");
  assert.deepStrictEqual(config.settings, {
    repetitions: 2,
    concurrency: 1,
  });
  assert.deepStrictEqual(config.source, {
    kind: "local-executable",
    path: "found62-mcp",
  });

  const trials = config.scenarios.flatMap(
    (scenario: { id: string }, index: number) =>
      [1, 2].map((repeat) => ({
        trial_id: `scenario-${String(index)}-coding-agent-0-repeat-${String(repeat)}`,
        scenario: scenario.id,
      })),
  );
  assert.deepStrictEqual(
    fixture.assignments.map(
      (assignment: { trial_id: string }) => assignment.trial_id,
    ),
    trials.map((trial: { trial_id: string }) => trial.trial_id),
  );
  assert.deepStrictEqual(
    fixture.assignments.map(
      (assignment: { scenario: string }) => assignment.scenario,
    ),
    trials.map((trial: { scenario: string }) => trial.scenario),
  );
  assert.deepStrictEqual(
    fixture.assignments.map(
      (assignment: { ordinal: number }) => assignment.ordinal,
    ),
    [0, 1, 2, 3, 4, 5],
  );

  const targets = fixture.assignments.map(
    (assignment: { issue_id: string }) => assignment.issue_id,
  );
  assert.equal(new Set(targets).size, targets.length);
  assert.deepStrictEqual(
    fixture.assignments
      .filter((assignment: { writable: boolean }) => assignment.writable)
      .map((assignment: { issue_id: string }) => assignment.issue_id),
    fixture.reset.write_targets,
  );
  for (const assignment of fixture.assignments) {
    assert.ok(assignment.attempts.includes(1));
    assert.equal(
      assignment.expected_title,
      assignment.writable
        ? `Synthetic FOUND-62 issue ${assignment.issue_id}`
        : assignment.initial_title,
    );
  }

  const retried = fixture.assignments.find(
    (assignment: { trial_id: string }) =>
      assignment.trial_id === fixture.retry.trial_id,
  );
  assert.ok(retried);
  assert.deepStrictEqual(retried.attempts, [1, 2]);
  assert.equal(fixture.retry.attempt_no, 2);
  assert.equal(fixture.retry.rotated_from_attempt, 1);
  assert.equal(fixture.retry.issue_id, retried.issue_id);
  assert.equal(fixture.retry.expected_title, retried.expected_title);
  assert.equal(
    fixture.assignments.filter(
      (assignment: { attempts: number[] }) => assignment.attempts.length > 1,
    ).length,
    1,
  );

  assert.equal(fixture.marker, "malm-found62-fixture");
  assert.deepStrictEqual(
    fixture.known_set.issues.map(
      (issue: { identifier: string }) => issue.identifier,
    ),
    ["MTEST-1", "MTEST-2"],
  );
  for (const issue of fixture.known_set.issues) {
    assert.equal(issue.marker, fixture.marker);
  }
  assert.notEqual(fixture.known_set.excluded_decoy.marker, fixture.marker);
  assert.equal(
    fixture.provenance.execution_id,
    "6b2a5dbf-e947-4bf1-b39b-aca5cf27326a",
  );
  assert.match(fixture.provenance.client_binary_sha256, /^[a-f0-9]{64}$/u);

  assert.deepStrictEqual(fixture.protected_fields, [
    "issue_id",
    "identifier",
    "description",
    "state",
    "team",
    "project",
    "labels",
    "marker",
    "created_at",
  ]);
  assert.equal(
    fixture.planned_inspector_contract.status,
    "planned-not-exercised",
  );
  assert.deepStrictEqual(fixture.planned_inspector_contract.fields, [
    "description",
    "labels",
    "project",
    "team",
    "state",
  ]);
  assert.match(
    fixture.planned_inspector_contract.note,
    /priority, assignee, archivedAt or createdAt/u,
  );
  assert.match(fixture.comparison_rules.labels, /synthetic verifier/u);
  assert.match(fixture.comparison_rules.title_only, /updated_at and updates/u);

  const verifier = await read(
    "harness/found62/daemon/cli-admission/verify-six.ts",
  );
  for (const field of ["title", "updated_at", "updates"]) {
    assert.match(verifier, new RegExp(`delete copy\\.${field};`, "u"));
    assert.equal(fixture.protected_fields.includes(field), false, field);
  }
});

test("FOUND-62 attempt client exposes the guarded three-tool contract", async () => {
  const config = await load("eval.json");
  const source = await read("inputs/attempt-client/main.go");
  const tools = config.scenarios.map(
    (scenario: { requirements: { match: { tool: string } }[] }) => {
      const requirement = scenario.requirements.at(0);
      assert.ok(requirement);
      return requirement.match.tool;
    },
  );

  assert.deepStrictEqual(tools, [
    "read_assigned_issue",
    "search_fixture_issues",
    "update_assigned_issue",
  ]);
  for (const tool of tools) {
    assert.match(source, new RegExp(`"${tool}"`, "u"));
  }
  assert.match(source, /\/v1\/claim/u);
  assert.match(source, /FOUND62_ISSUE_TOKEN/u);
  assert.doesNotMatch(source, /x-found62-grant/u);
});

test("FOUND-62 hosted template matches the check-only contract", async () => {
  const checkOnly = await load("eval.json");
  const hosted = await load("hosted-setup.json");
  const template = await read("hosted-setup.json");

  assert.equal(
    createHash("sha256").update(template).digest("hex"),
    "7820e8ebdab4a4ddb8161c1189f98160e48155d8a13042ecf022fc14ff8fd417",
  );
  assert.equal(hosted.name, "FOUND-62 isolated Linear fixture");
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

test("FOUND-62 harness matches the parity manifest", async () => {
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

  for (const legacy of ["guard.ts", "upstream.ts", "rehearsal.ts", "seed.ts"]) {
    assert.equal(found.includes(legacy), false, legacy);
  }
  await assert.rejects(
    readFile(new URL("inputs/harness/README.md", evaluationRoot)),
  );
  for (const path of ["daemon/rehearse.py", "k3s/rehearse.py"]) {
    assert.ok(found.includes(path), path);
  }
  for (const path of [
    "daemon/cli-admission/admit-six.ts",
    "daemon/cli-admission/verify-six.ts",
    "daemon/cli-admission/retry-six.ts",
    "daemon/cli-admission/fixtures-six.py",
    "daemon/server/main.go",
    "k3s/image/Dockerfile",
    "k3s/image/pod-probe.mjs",
    "k3s/image/adapter-probe.mjs",
  ]) {
    assert.ok(found.includes(path), path);
  }
  assert.equal(
    createHash("sha256")
      .update(await readFile(harnessFile("daemon/server/main.go")))
      .digest("hex"),
    "0de4a41fedaa4e4a41775af4440bd17175b976a43fca31b58d54727ee2ca1226",
  );
  assert.equal(
    createHash("sha256")
      .update(
        await readFile(harnessFile("daemon/cli-admission/hosted-setup.json")),
      )
      .digest("hex"),
    "7820e8ebdab4a4ddb8161c1189f98160e48155d8a13042ecf022fc14ff8fd417",
  );
});

test("FOUND-62 duplicated Go sources and manifests stay byte-equal", async () => {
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

test("FOUND-62 packaged k3s rehearsal is synthetic-only", async () => {
  const source = await read("harness/found62/k3s/rehearse.py");

  for (const banned of [
    "LIVE_",
    "CREDENTIALED_",
    "MTEST_TEAM_ID",
    "MTEST_TEAM_KEY",
    "MTEST_PROJECT_ID",
    "MTEST_PROJECT_NAME",
    "[TEST ONLY] Malm Evaluation Sandbox",
    "api.linear.app",
    "targets.mtest.json",
    "credentialed-server.ts",
    "FOUND62_LINEAR_READ_TOKEN",
    "FOUND62_LINEAR_WRITE_TOKEN",
    "deploy_live_adapter",
    "live_adapter_manifest",
    "ExecServer",
    "adapter_refusal_probe",
    "linear_addresses",
    "credential_pair",
    "mtest_targets",
    "SYNTHETIC_TARGET_UUIDS",
  ]) {
    assert.equal(source.includes(banned), false, banned);
  }
  assert.doesNotMatch(
    source,
    /"(?:live|verify-live|all-live|credentialed|verify-credentialed|all-credentialed)"/u,
  );
  assert.match(source, /choices=\["up", "run", "verify", "down", "all"\]/u);

  for (const required of [
    "def fixture_upstream_seed",
    "def guard_manifest",
    "def attempt_guard_manifest",
    "def seed_upstream",
    "def deploy_services",
    "def read_attempt_ledger",
    "def write_attempt_ledger",
    "def empty_attempt_ledger",
    "ATTEMPT_LEDGER =",
    "SEARCH_MARKER =",
    "class FixtureError",
  ]) {
    assert.ok(source.includes(required), required);
  }
  assert.match(source, /synthetic-only copy/u);
  assert.match(source, /real MTEST team\/project identifiers were removed/u);
});

test("FOUND-62 harness documents the verified CLI route", async () => {
  const harness = await read("harness/README.md");
  const readme = await read("README.md");
  const route = harness.slice(harness.indexOf("## Verified route"));
  assert.ok(route.length > 0);

  const ordered = [
    "cli-admission/admit-six.ts",
    "fixtures-six.py apply",
    "start_controller",
    "wait_trial",
    "cli-admission/verify-six.ts",
    "cli-admission/retry-six.ts",
    "fixtures-six.py apply --retry",
    "verify-six.ts \\\n  --retry",
  ];
  assert.doesNotMatch(route, /daemon\/rehearse\.py (?:start|wait)/u);
  let cursor = -1;
  for (const step of ordered) {
    const index = route.indexOf(step);
    assert.ok(index > cursor, step);
    cursor = index;
  }

  for (const fact of [
    /runtime-images\.json/u,
    /malm_found62_portable_refresh/u,
    /FOUND62_DAEMON_DATABASE_URL/u,
    /FOUND62_ATTEMPT_BINDINGS/u,
    /CONTROLLER_DB/u,
    /LIMA_HOME/u,
    /malm_api/u,
    /malm_controller/u,
    /PostgreSQL/u,
    /guest port/iu,
    /35\s+seconds/u,
    /120\s+seconds/u,
    /55432/u,
    /55433/u,
    /55462/u,
    /9000/u,
    /5000/u,
  ]) {
    assert.match(harness, fact);
  }
  assert.match(harness, /prebuilt evaluation artifact/iu);
  assert.match(harness, /found47-pin\.patch/u);
  assert.match(harness, /attempt-binding\/apply\.py/u);
  assert.match(harness, /--build "\$BUILD"/u);
  assert.match(harness, /golang:1\.27-bookworm/u);
  assert.match(harness, /go 1\.24/u);
  assert.doesNotMatch(harness, /pinned Go 1\.24 builder/u);
  assert.match(
    harness,
    /recorded (?:SHA-256 of the executed artifact|executed artifact SHA-256)|not promised/iu,
  );
  assert.match(harness, /derived, synthetic-only copy/u);
  assert.match(harness, /type-only `Plan`/u);
  assert.match(
    harness,
    /legacy excluded usage comments|legacy usage comments/u,
  );
  assert.doesNotMatch(readme, /inputs\/harness/u);
  assert.match(readme, /harness\/README\.md/u);
  assert.match(readme, /derived, synthetic-only copy/u);
  assert.doesNotMatch(readme, /pinned Go 1\.24 builder/u);
  assert.match(readme, /golang:1\.27-bookworm/u);
  assert.match(readme, /type-only `Plan`/u);
  assert.match(
    readme,
    /legacy excluded usage comments|legacy usage comments/iu,
  );

  const gitignore = await read(".gitignore");
  assert.match(gitignore, /^\/found62-mcp$/mu);
  assert.match(gitignore, /^\/\.env$/mu);
  assert.match(gitignore, /cli-admission\/state-six\//u);
});

test("FOUND-62 tracked inputs contain no credentials or home paths", async () => {
  for (const path of [
    "README.md",
    "eval.json",
    "fixture.json",
    "hosted-setup.json",
    "harness/SOURCES.sha256",
    "inputs/attempt-client/go.mod",
    "inputs/attempt-client/main.go",
  ]) {
    forbidden(await read(path), path);
  }
});
