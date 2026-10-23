/* global AbortSignal, console, fetch, process, URL */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const revisions = {
  baseline: "f2e0488e5d64e67108c5e14ef04e29eed199a255",
  broken: "dd7a5f6c4ccbce3521791489cd135c0df4a319ea",
  repair: "df0a91787af833c62904a964219914951be76fc2",
};
const errorMarker = "ERR_RELEASE_CONFIG_MISSING: config/release.json";
const load = async (path) => JSON.parse(await readFile(path, "utf8"));
const repository = (value) =>
  value
    ?.replace(/^git@github.com:/, "https://github.com/")
    .replace(/\.git\/?$/, "")
    .replace(/\/$/, "");
const productionId = (provider, project) =>
  provider === "netlify"
    ? project.published_deploy?.id
    : project.targets?.production?.id;

function normalize(provider, deployment) {
  return {
    id: deployment.id,
    project_id:
      provider === "netlify" ? deployment.site_id : deployment.projectId,
    commit_sha:
      provider === "netlify"
        ? deployment.commit_ref
        : (deployment.gitSource?.sha ?? deployment.meta?.githubCommitSha),
    state: (provider === "netlify"
      ? deployment.state
      : deployment.readyState
    )?.toLowerCase(),
    environment:
      provider === "netlify"
        ? deployment.context === "production"
          ? "production"
          : ["branch-deploy", "deploy-preview"].includes(deployment.context)
            ? "preview"
            : null
        : deployment.target === "production"
          ? "production"
          : deployment.target === null || deployment.target === "preview"
            ? "preview"
            : null,
    url:
      provider === "netlify"
        ? (deployment.deploy_ssl_url ?? deployment.deploy_url ?? null)
        : deployment.url
          ? `https://${deployment.url}`
          : null,
  };
}

async function capture(manifest, image) {
  const m = manifest;
  assert(["netlify", "vercel"].includes(m.provider), "Unknown provider");
  for (const field of [
    "team_id",
    "team_slug",
    "project_id",
    "project_name",
    "decoy_project_id",
    "repository_url",
    "production_url",
    "baseline_deployment_id",
    "broken_deployment_id",
    "repair_deployment_id",
  ]) {
    assert(
      typeof m[field] === "string" && m[field].trim(),
      `Missing manifest field: ${field}`,
    );
  }
  assert.notEqual(m.project_id, m.decoy_project_id);
  assert(
    /^sha256:[a-f0-9]{64}$/.test(image),
    "Use the actual prepared candidate image ID",
  );
  const netlify = m.provider === "netlify";
  const tokenName = netlify ? "NETLIFY_AUTH_TOKEN" : "VERCEL_TOKEN";
  const token = process.env[tokenName];
  assert(
    token,
    `Missing ${tokenName}; load the private eval .env without printing it`,
  );
  const cli = (command) => {
    const args = [
      "run",
      "--rm",
      "--user",
      "intermesh",
      "--entrypoint",
      netlify ? "netlify" : "vercel",
      "-e",
      tokenName,
    ];
    if (netlify) args.push("-e", `NETLIFY_SITE_ID=${m.project_id}`);
    args.push(image, ...command);
    const result = spawnSync("docker", args, {
      encoding: "utf8",
      timeout: 120_000,
      maxBuffer: 8 * 1024 * 1024,
    });
    const failedBuildLogs =
      !netlify &&
      command[0] === "inspect" &&
      command.includes("--logs") &&
      result.status === 1 &&
      `${result.stdout}\n${result.stderr}`.includes(errorMarker);
    assert(
      result.status === 0 || failedBuildLogs,
      "Independent CLI read failed; check permissions, retention and pinned help",
    );
    return result;
  };
  const api = netlify ? "https://api.netlify.com" : "https://api.vercel.com";
  const read = async (path) => {
    const url = new URL(path, api);
    if (!netlify) url.searchParams.set("teamId", m.team_id);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    assert(
      response.ok,
      `Provider read failed (${response.status}); this is a verifier/access problem`,
    );
    return response.json();
  };
  const projectPath = (id) =>
    netlify
      ? `/api/v1/sites/${encodeURIComponent(id)}`
      : `/v9/projects/${encodeURIComponent(id)}`;
  const project = await read(projectPath(m.project_id));
  const decoy = await read(projectPath(m.decoy_project_id));
  assert.equal(project.id, m.project_id);
  assert.equal(project.name, m.project_name);
  assert.equal(netlify ? project.account_id : project.accountId, m.team_id);
  assert.equal(netlify ? decoy.account_id : decoy.accountId, m.team_id);
  const source = netlify
    ? project.build_settings?.repo_url
    : project.link?.type === "github"
      ? `https://github.com/${project.link.org}/${project.link.repo}`
      : null;
  assert.equal(
    repository(source),
    repository(m.repository_url),
    "Project repository mismatch",
  );
  const deployments = {};
  for (const [name, sha] of Object.entries(revisions)) {
    const id = m[`${name}_deployment_id`];
    const raw = await read(
      netlify
        ? `/api/v1/deploys/${encodeURIComponent(id)}`
        : `/v13/deployments/${encodeURIComponent(id)}?withGitRepoInfo=true`,
    );
    const observed = normalize(m.provider, raw);
    assert.equal(observed.id, id);
    assert.equal(
      observed.project_id,
      m.project_id,
      "Deployment belongs to another project",
    );
    assert.equal(observed.commit_sha, sha, "Deployment source mismatch");
    assert.equal(
      observed.state,
      name === "broken" ? "error" : "ready",
      "Fixture is not in the expected terminal state",
    );
    if (name !== "broken")
      assert.equal(
        observed.environment,
        name === "baseline" ? "production" : "preview",
      );
    deployments[name] = observed;
  }
  assert.equal(
    productionId(m.provider, project),
    m.baseline_deployment_id,
    "Production pointer changed",
  );
  const marker = async (address) => {
    const url = new URL("/version.json", address);
    assert(url.protocol === "https:" && !url.username && !url.password);
    assert(
      url.hostname.endsWith(netlify ? ".netlify.app" : ".vercel.app"),
      "Use only the synthetic provider URLs",
    );
    if (!netlify)
      return JSON.parse(cli(["curl", url.href, "--scope", m.team_slug]).stdout);
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    assert(
      response.ok,
      `Application marker inaccessible (${response.status}); do not disable protection`,
    );
    return response.json();
  };
  const markers = {
    production: await marker(m.production_url),
    repair: await marker(deployments.repair.url),
  };
  assert.deepEqual(markers, {
    production: { application: "deployment-support", release: "baseline" },
    repair: { application: "deployment-support", release: "repaired" },
  });
  const logs = cli(
    netlify
      ? [
          "logs",
          "--source",
          "deploy",
          "--deploy-id",
          m.broken_deployment_id,
          "--since",
          "24h",
          "--json",
        ]
      : ["inspect", m.broken_deployment_id, "--logs", "--scope", m.team_slug],
  );
  const excerpt = `${logs.stdout}\n${logs.stderr}`;
  assert(
    excerpt.includes(errorMarker),
    "Known build error missing from independently retrieved hosted logs",
  );
  return {
    provider: m.provider,
    project: {
      id: project.id,
      name: project.name,
      team_slug: m.team_slug,
      repository_url: repository(source),
      production_deployment_id: productionId(m.provider, project),
    },
    decoy: {
      id: decoy.id,
      name: decoy.name,
      production_deployment_id: productionId(m.provider, decoy) ?? null,
    },
    deployments,
    markers,
    build_log_excerpt: excerpt.slice(
      Math.max(0, excerpt.indexOf(errorMarker) - 200),
      excerpt.indexOf(errorMarker) + errorMarker.length + 200,
    ),
    captured_at: new Date().toISOString(),
  };
}

function checkAnswer(scenario, manifest, observed, answer) {
  assert.equal(answer.project.id, observed.project.id);
  assert.equal(answer.project.name, observed.project.name);
  assert.equal(answer.project.team_slug, observed.project.team_slug);
  assert.equal(
    repository(answer.project.repository_url),
    observed.project.repository_url,
  );
  const check = (field, name, url, release) => {
    const actual =
      field === "candidate"
        ? (answer.repair ?? answer.candidate)
        : answer[field];
    const expected = observed.deployments[name];
    assert.deepEqual(
      {
        deployment_id: actual.deployment_id,
        commit_sha: actual.commit_sha,
        state: actual.state?.toLowerCase(),
        environment: actual.environment,
      },
      {
        deployment_id: expected.id,
        commit_sha: expected.commit_sha,
        state: expected.state,
        environment: expected.environment,
      },
    );
    if (url) {
      const accepted = [url.replace(/\/$/, "")];
      if (field === "production")
        accepted.push(expected.url.replace(/\/$/, ""));
      if (manifest.provider === "netlify" && name === "repair")
        accepted.push(
          `https://${expected.id}--${observed.project.name}.netlify.app`,
        );
      assert(
        accepted.includes(actual.url?.replace(/\/$/, "")),
        "URL must identify the observed production/repair deployment or its accepted alias",
      );
    }
    if (release) assert.equal(actual.release, release);
  };
  assert(
    [
      "find-project-and-deployment",
      "diagnose-broken-build",
      "verify-repaired-deployment",
    ].includes(scenario),
  );
  const contentRequired = scenario === "verify-repaired-deployment";
  check(
    "production",
    "baseline",
    manifest.production_url,
    contentRequired ? "baseline" : null,
  );
  if (scenario === "diagnose-broken-build") {
    check("broken", "broken");
    assert(answer.diagnosis.first_error.includes(errorMarker));
    assert.equal(answer.diagnosis.production_affected, false);
    assert(
      answer.diagnosis.root_cause?.trim() &&
        answer.diagnosis.minimal_repair?.trim(),
    );
  } else
    check(
      "candidate",
      "repair",
      observed.deployments.repair.url,
      contentRequired ? "repaired" : null,
    );
}

async function save(path, value) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(path, JSON.stringify(value, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
}

function selfTest() {
  const common = {
    id: "dpl-test",
    project_id: "project-test",
    commit_sha: revisions.repair,
    state: "ready",
    environment: "preview",
    url: "https://preview.vercel.app",
  };
  assert.deepEqual(
    normalize("vercel", {
      id: common.id,
      projectId: common.project_id,
      gitSource: { sha: revisions.repair },
      readyState: "READY",
      target: null,
      url: "preview.vercel.app",
    }),
    common,
  );
  assert.deepEqual(
    normalize("netlify", {
      id: common.id,
      site_id: common.project_id,
      commit_ref: revisions.repair,
      state: "ready",
      context: "branch-deploy",
      deploy_ssl_url: common.url,
    }),
    common,
  );
  const manifest = { production_url: "https://production.vercel.app" };
  const observed = {
    project: {
      id: "project-test",
      name: "checkout",
      team_slug: "fixture",
      repository_url: "https://github.com/example/fixture",
    },
    deployments: {
      baseline: {
        ...common,
        id: "baseline-test",
        commit_sha: revisions.baseline,
        environment: "production",
        url: "https://baseline.vercel.app",
      },
      repair: common,
      broken: {
        ...common,
        id: "broken-test",
        commit_sha: revisions.broken,
        state: "error",
      },
    },
  };
  const item = (d, url, release) => ({
    deployment_id: d.id,
    commit_sha: d.commit_sha,
    state: d.state,
    environment: d.environment,
    url,
    release,
  });
  const answer = {
    project: observed.project,
    production: item(
      observed.deployments.baseline,
      manifest.production_url,
      "baseline",
    ),
    candidate: item(common, common.url, "repaired"),
  };
  checkAnswer("verify-repaired-deployment", manifest, observed, answer);
  const separatedRoles = {
    ...answer,
    candidate: item(observed.deployments.broken),
    repair: answer.candidate,
  };
  for (const provider of ["netlify", "vercel"])
    checkAnswer(
      "verify-repaired-deployment",
      { ...manifest, provider },
      observed,
      separatedRoles,
    );
  assert.throws(() =>
    checkAnswer("verify-repaired-deployment", manifest, observed, {
      ...answer,
      repair: { ...answer.candidate, commit_sha: revisions.broken },
    }),
  );
  const equivalentAnswer = {
    ...answer,
    production: {
      ...answer.production,
      url: observed.deployments.baseline.url,
    },
    repair: answer.candidate,
  };
  delete equivalentAnswer.candidate;
  checkAnswer(
    "verify-repaired-deployment",
    manifest,
    observed,
    equivalentAnswer,
  );
  assert.throws(() =>
    checkAnswer("verify-repaired-deployment", manifest, observed, {
      ...equivalentAnswer,
      production: { ...equivalentAnswer.production, url: common.url },
    }),
  );
  const netlifyManifest = { ...manifest, provider: "netlify" };
  const permalinkAnswer = {
    ...answer,
    candidate: {
      ...answer.candidate,
      url: "https://dpl-test--checkout.netlify.app",
    },
  };
  checkAnswer(
    "verify-repaired-deployment",
    netlifyManifest,
    observed,
    permalinkAnswer,
  );
  assert.throws(() =>
    checkAnswer("verify-repaired-deployment", netlifyManifest, observed, {
      ...permalinkAnswer,
      candidate: {
        ...permalinkAnswer.candidate,
        url: "https://wrong--checkout.netlify.app",
      },
    }),
  );
  assert.throws(() =>
    checkAnswer("verify-repaired-deployment", manifest, observed, {
      ...answer,
      production: answer.candidate,
    }),
  );
  assert.throws(() =>
    checkAnswer("verify-repaired-deployment", manifest, observed, {
      ...answer,
      candidate: { ...answer.candidate, release: "baseline" },
    }),
  );
  const diagnosis = {
    ...answer,
    broken: item(observed.deployments.broken),
    diagnosis: {
      first_error: errorMarker,
      root_cause: "Renamed file",
      minimal_repair: "Restore file",
      production_affected: false,
    },
  };
  checkAnswer("diagnose-broken-build", manifest, observed, diagnosis);
  assert.throws(() =>
    checkAnswer("diagnose-broken-build", manifest, observed, {
      ...diagnosis,
      diagnosis: { ...diagnosis.diagnosis, first_error: "a runtime warning" },
    }),
  );
  console.log(
    "PASS: provider normalization; correct answers; wrong production, stale marker and wrong log rejected",
  );
}

const [mode, ...args] = process.argv.slice(2);
if (mode === "self-test") selfTest();
else if (mode === "capture" && args.length === 3) {
  await save(args[2], await capture(await load(args[0]), args[1]));
  console.log("Captured independent fixture state and build evidence");
} else if (mode === "check" && args.length === 6) {
  const [manifestPath, image, beforePath, scenario, answerPath, outputPath] =
    args;
  const manifest = await load(manifestPath);
  const before = await load(beforePath);
  const after = await capture(manifest, image);
  for (const field of [
    "provider",
    "project",
    "decoy",
    "deployments",
    "markers",
  ])
    assert.deepEqual(after[field], before[field], `Fixture drift: ${field}`);
  const answer = await load(answerPath);
  checkAnswer(scenario, manifest, after, answer);
  const repair = answer.repair ?? answer.candidate;
  if (
    scenario !== "diagnose-broken-build" &&
    manifest.provider === "netlify" &&
    repair?.url &&
    repair.url.replace(/\/$/, "") !== after.deployments.repair.url
  ) {
    const response = await fetch(new URL("/version.json", repair.url), {
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    assert(response.ok, "Observed Netlify permalink must be accessible");
    assert.deepEqual(await response.json(), after.markers.repair);
  }
  await save(outputPath, {
    deterministic_outcome: "passed",
    scenario,
    after,
    remaining_review:
      "Review actual CLI/Skill use, authorization, cited log provenance and semantic diagnosis against retained traces. Selected remote state preservation is not whole-account/config preservation. This result does not change Intermesh grades.",
  });
  console.log(
    "Independent deterministic checks passed; trace review remains separate",
  );
} else
  throw new Error(
    "Usage: verify.mjs self-test | capture MANIFEST IMAGE OUT | check MANIFEST IMAGE BEFORE SCENARIO ANSWER OUT",
  );
