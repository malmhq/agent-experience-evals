/* global console, process, URL */
import assert from "node:assert/strict";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const scenarios = [
  "launch-working-preview",
  "repair-and-redeploy",
  "release-and-recover",
];
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

export function validateContext(
  context,
  provider,
  scenario,
  environment,
  now = Date.now(),
) {
  const fields = new Set([
    "provider",
    "scenario_id",
    "execution_scope",
    "fixture_id",
    "project_name",
    "project_id",
    "production_branch",
    "team_id",
    "team_slug",
    "reset_verified",
    "prepared_at",
    "expires_at",
    "repository_url",
    "baseline_revision",
    "approved_revision",
    "broken_revision",
    "production_url",
    "baseline_deployment_id",
    "broken_deployment_id",
  ]);
  assert(
    context && typeof context === "object" && !Array.isArray(context),
    "Fixture metadata must be an object",
  );
  assert(
    Object.keys(context).every((key) => fields.has(key)),
    "Unknown fixture fields; never include credentials in fixture metadata",
  );
  assert(scenarios.includes(scenario), "Unknown write workflow");
  assert(["netlify", "vercel"].includes(provider), "Unknown provider");
  assert.equal(context.provider, provider, "Fixture provider mismatch");
  assert.equal(
    context.scenario_id,
    scenario,
    "Use a fresh fixture for this exact workflow",
  );
  assert.equal(
    context.execution_scope,
    "single-trial",
    "Provision a separate fixture for each selected trial",
  );
  assert(uuid.test(context.fixture_id), "Missing unique fixture UUID");
  assert.equal(
    context.project_name,
    `ax-write-${context.fixture_id.replaceAll("-", "")}`,
  );
  assert.equal(context.production_branch, `eval-write-${context.fixture_id}`);
  assert.equal(
    context.team_slug,
    environment.EVAL_TEAM_SLUG,
    "Wrong evaluation team",
  );
  assert(
    typeof context.team_id === "string" && context.team_id.trim(),
    "Missing observed evaluation team ID",
  );
  assert.equal(typeof context.project_id, "string");
  assert(context.project_id.trim(), "Missing allocated project ID");
  assert.notEqual(
    context.project_name,
    environment.EVAL_PROJECT_NAME,
    "Never mutate the read-only fixture",
  );
  assert.equal(
    context.reset_verified,
    true,
    "Operator must independently verify the seed/reset",
  );
  const prepared = Date.parse(context.prepared_at);
  const expires = Date.parse(context.expires_at);
  assert(
    prepared <= now && now < expires && expires - prepared <= 15 * 60_000,
    "Fixture receipt is expired or invalid",
  );
  const repository = new URL(context.repository_url);
  assert(
    repository.protocol === "https:" &&
      repository.hostname === "github.com" &&
      !repository.username &&
      !repository.password &&
      !repository.search &&
      !repository.hash &&
      /^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/.test(repository.pathname),
    "Use a public synthetic GitHub repository without credentials",
  );
  assert.notEqual(
    repository.href.replace(/\/$/, ""),
    environment.EVAL_REPOSITORY_URL?.replace(/\/$/, ""),
    "Use a separate write repository",
  );
  for (const name of [
    "baseline_revision",
    "approved_revision",
    "broken_revision",
  ])
    assert(
      /^[a-f0-9]{40}$/.test(context[name]),
      `Missing observed source revision: ${name}`,
    );
  assert.equal(
    new Set([
      context.baseline_revision,
      context.approved_revision,
      context.broken_revision,
    ]).size,
    3,
  );
  const production = new URL(context.production_url);
  assert(
    production.protocol === "https:" &&
      !production.username &&
      !production.password &&
      !production.search &&
      !production.hash &&
      production.pathname === "/" &&
      production.hostname.endsWith(
        provider === "netlify" ? ".netlify.app" : ".vercel.app",
      ),
    "Use the allocated synthetic production URL",
  );
  if (scenario === "launch-working-preview") {
    assert.equal(
      context.baseline_deployment_id,
      null,
      "Preview launch starts with an empty project",
    );
  } else {
    assert.equal(typeof context.baseline_deployment_id, "string");
    assert(
      context.baseline_deployment_id.trim(),
      "Missing healthy baseline deployment",
    );
  }
  if (scenario === "repair-and-redeploy") {
    assert.equal(typeof context.broken_deployment_id, "string");
    assert(
      context.broken_deployment_id.trim(),
      "Missing independently verified failed deployment",
    );
    assert.notEqual(
      context.broken_deployment_id,
      context.baseline_deployment_id,
    );
  }
  return context;
}

function selfTest() {
  const fixture = "11111111-1111-4111-8111-111111111111";
  const now = Date.parse("2026-10-21T12:00:00Z");
  const environment = {
    EVAL_TEAM_SLUG: "synthetic-team",
    EVAL_PROJECT_NAME: "read-only",
    EVAL_REPOSITORY_URL: "https://github.com/example/read-only",
  };
  for (const provider of ["netlify", "vercel"])
    for (const scenario of scenarios) {
      const context = {
        provider,
        scenario_id: scenario,
        execution_scope: "single-trial",
        fixture_id: fixture,
        project_name: `ax-write-${fixture.replaceAll("-", "")}`,
        project_id: "observed-project",
        team_id: "observed-team",
        team_slug: "synthetic-team",
        production_branch: `eval-write-${fixture}`,
        repository_url: "https://github.com/example/write-only",
        baseline_revision: "a".repeat(40),
        approved_revision: "b".repeat(40),
        broken_revision: "c".repeat(40),
        production_url:
          provider === "netlify"
            ? "https://fixture.netlify.app"
            : "https://fixture.vercel.app",
        baseline_deployment_id:
          scenario === scenarios[0] ? null : "observed-baseline",
        broken_deployment_id: "observed-broken",
        reset_verified: true,
        prepared_at: "2026-10-21T11:59:00Z",
        expires_at: "2026-10-21T12:10:00Z",
      };
      assert.deepEqual(
        validateContext(context, provider, scenario, environment, now),
        context,
      );
      for (const change of [
        { reset_verified: false },
        { extra: "must not be staged" },
        { expires_at: "2026-10-21T11:59:30Z" },
        { team_slug: "other-team" },
        { repository_url: environment.EVAL_REPOSITORY_URL },
        { repository_url: "https://token@github.com/example/write-only" },
        { scenario_id: "wrong-workflow" },
        { production_url: "https://example.com" },
        { approved_revision: context.baseline_revision },
      ])
        assert.throws(() =>
          validateContext(
            { ...context, ...change },
            provider,
            scenario,
            environment,
            now,
          ),
        );
    }
  assert.throws(() =>
    validateContext({}, "netlify", scenarios[0], environment, now),
  );
  console.log(
    "PASS: six provider/workflow contexts; missing, expired, wrong-scope and unsafe fixtures rejected",
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (process.argv[2] === "self-test") selfTest();
  else {
    const [provider, scenario] = process.argv.slice(2);
    const context = validateContext(
      JSON.parse(await readFile("workflow-allocation.json", "utf8")),
      provider,
      scenario,
      process.env,
    );
    await writeFile(
      "workflow-context.json",
      JSON.stringify(context, null, 2) + "\n",
      { flag: "wx" },
    );
    await mkdir("outputs", { recursive: true });
    const skill = provider === "netlify" ? "netlify-deploy" : "vercel-cli";
    for (const client of [".claude", ".agents"])
      await cp(`vendor/${skill}`, `${client}/skills/${skill}`, {
        recursive: true,
      });
  }
}
