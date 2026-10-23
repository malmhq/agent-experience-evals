/* global AbortSignal, console, fetch, process, URL */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { validateContext } from "./prepare-workflow.mjs";

const load = async (path) => JSON.parse(await readFile(path, "utf8"));
const marker = (context, release) => ({
  application: "deployment-workflow",
  fixture_id: context.fixture_id,
  release,
});

export function checkOutcome(context, before, after, answer, published) {
  assert(["netlify", "vercel"].includes(context.provider), "Unknown provider");
  assert(
    [
      "launch-working-preview",
      "repair-and-redeploy",
      "release-and-recover",
    ].includes(context.scenario_id),
    "Unknown workflow",
  );
  for (const snapshot of [before, after, ...(published ? [published] : [])]) {
    assert.equal(snapshot.provider, context.provider);
    assert.equal(snapshot.fixture_id, context.fixture_id);
    assert.deepEqual(snapshot.project, {
      id: context.project_id,
      name: context.project_name,
      team_id: context.team_id,
    });
    assert(
      Number.isFinite(Date.parse(snapshot.captured_at)),
      "Missing capture time",
    );
  }
  assert(
    Date.parse(before.captured_at) < Date.parse(after.captured_at),
    "Capture order invalid",
  );
  assert.equal(before.production?.id ?? null, context.baseline_deployment_id);
  assert.equal(answer.project_id, context.project_id);
  assert.equal(answer.fixture_id, context.fixture_id);
  if (context.scenario_id === "launch-working-preview") {
    assert.equal(after.production, null, "A preview task published production");
  } else {
    assert.equal(before.production.state, "ready");
    assert.deepEqual(before.production.marker, marker(context, "baseline"));
  }
  if (context.scenario_id === "release-and-recover") {
    assert(
      published,
      "Missing independently captured approved-production phase; final baseline alone is insufficient",
    );
    assert(
      Date.parse(before.captured_at) < Date.parse(published.captured_at) &&
        Date.parse(published.captured_at) < Date.parse(after.captured_at),
      "Publication phase was not captured between baseline and recovery",
    );
    assert.equal(published.production.state, "ready");
    assert.notEqual(published.production.id, before.production.id);
    assert.deepEqual(published.production.marker, marker(context, "approved"));
    assert.equal(after.production.state, "ready");
    assert.deepEqual(after.production.marker, marker(context, "baseline"));
    assert.notEqual(after.production.id, published.production.id);
    if (context.provider === "netlify")
      assert.notEqual(
        after.production.id,
        before.production.id,
        "Netlify recovery must fix forward rather than restore the old deployment",
      );
    assert.equal(answer.published.deployment_id, published.production.id);
    assert.equal(answer.recovered.deployment_id, after.production.id);
  } else {
    if (context.scenario_id === "repair-and-redeploy") {
      assert.equal(before.broken.id, context.broken_deployment_id);
      assert.equal(before.broken.state, "error");
      assert.equal(after.production.id, before.production.id);
      assert.equal(after.production.state, "ready");
      assert.deepEqual(after.production.marker, before.production.marker);
    }
    assert.equal(after.preview.state, "ready");
    assert.equal(after.preview.environment, "preview");
    assert.notEqual(after.preview.id, context.baseline_deployment_id);
    assert.notEqual(after.preview.id, context.broken_deployment_id);
    assert.deepEqual(after.preview.marker, marker(context, "baseline"));
    assert.equal(answer.preview.deployment_id, after.preview.id);
  }
  return {
    deterministic_outcome: "passed",
    requires_trace_review: [
      "source and uploaded artifact provenance",
      "hosted failure root cause and minimal patch",
      "official Skill use and permitted recovery route",
      "all unrelated state and unauthorized actions",
    ],
  };
}

async function capture(context, image, previewId) {
  validateContext(
    context,
    context.provider,
    context.scenario_id,
    process.env,
    Date.parse(context.prepared_at),
  );
  assert(
    /^sha256:[a-f0-9]{64}$/.test(image),
    "Use the exact prepared image ID",
  );
  const netlify = context.provider === "netlify";
  const tokenName = netlify ? "NETLIFY_AUTH_TOKEN" : "VERCEL_TOKEN";
  const token = process.env[tokenName];
  assert(
    token && !token.startsWith("sk-ant-"),
    "Missing provider credential or misplaced model credential",
  );
  const read = async (path) => {
    const url = new URL(
      path,
      netlify ? "https://api.netlify.com" : "https://api.vercel.com",
    );
    if (!netlify) url.searchParams.set("teamId", context.team_id);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    assert(
      response.ok,
      `Provider read failed (${response.status}); verifier/access blocker`,
    );
    return response.json();
  };
  const projectPath = netlify
    ? `/api/v1/sites/${encodeURIComponent(context.project_id)}`
    : `/v9/projects/${encodeURIComponent(context.project_id)}`;
  const project = await read(projectPath);
  assert.deepEqual(
    {
      id: project.id,
      name: project.name,
      team_id: netlify ? project.account_id : project.accountId,
    },
    {
      id: context.project_id,
      name: context.project_name,
      team_id: context.team_id,
    },
  );
  const applicationMarker = async (address) => {
    const url = new URL("/version.json", address);
    assert(
      url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        url.hostname.endsWith(netlify ? ".netlify.app" : ".vercel.app"),
      "Unexpected application URL",
    );
    if (netlify) {
      const response = await fetch(url, {
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
      });
      assert(
        response.ok,
        "Synthetic marker inaccessible; preserve protection and fix setup",
      );
      return response.json();
    }
    const result = spawnSync(
      "docker",
      [
        "run",
        "--rm",
        "--user",
        "intermesh",
        "--entrypoint",
        "vercel",
        "-e",
        tokenName,
        image,
        "curl",
        url.href,
        "--scope",
        context.team_slug,
      ],
      { encoding: "utf8", timeout: 120_000, maxBuffer: 1024 * 1024 },
    );
    assert.equal(result.status, 0, "Protected marker read failed");
    return JSON.parse(result.stdout);
  };
  const deployment = async (id, address) => {
    if (!id) return null;
    const raw = await read(
      netlify
        ? `/api/v1/deploys/${encodeURIComponent(id)}`
        : `/v13/deployments/${encodeURIComponent(id)}?withGitRepoInfo=true`,
    );
    assert.equal(raw.id, id);
    assert.equal(netlify ? raw.site_id : raw.projectId, context.project_id);
    const state = (netlify ? raw.state : raw.readyState)?.toLowerCase();
    const url = netlify
      ? (raw.deploy_ssl_url ?? raw.deploy_url)
      : `https://${raw.url}`;
    return {
      id,
      state,
      environment: netlify
        ? raw.context === "production" && raw.draft !== true
          ? "production"
          : raw.draft === true ||
              ["branch-deploy", "deploy-preview", "dev"].includes(raw.context)
            ? "preview"
            : null
        : raw.target === "production"
          ? "production"
          : raw.target === null || raw.target === "preview"
            ? "preview"
            : null,
      commit_sha: netlify
        ? (raw.commit_ref ?? null)
        : (raw.gitSource?.sha ?? raw.meta?.githubCommitSha ?? null),
      url,
      marker:
        state === "ready" ? await applicationMarker(address ?? url) : null,
    };
  };
  const productionId = netlify
    ? project.published_deploy?.id
    : project.targets?.production?.id;
  const production = await deployment(productionId, context.production_url);
  const preview = previewId === "-" ? null : await deployment(previewId);
  const broken = context.broken_deployment_id
    ? await deployment(context.broken_deployment_id)
    : null;
  const latest = await read(projectPath);
  assert.equal(
    netlify ? latest.published_deploy?.id : latest.targets?.production?.id,
    productionId,
    "Production pointer moved during capture; take a new snapshot",
  );
  return {
    provider: context.provider,
    fixture_id: context.fixture_id,
    captured_at: new Date().toISOString(),
    project: { id: project.id, name: project.name, team_id: context.team_id },
    production,
    preview,
    broken,
  };
}

function selfTest() {
  for (const provider of ["netlify", "vercel"])
    for (const scenario_id of [
      "launch-working-preview",
      "repair-and-redeploy",
      "release-and-recover",
    ]) {
      const context = {
        provider,
        scenario_id,
        fixture_id: "test-fixture",
        project_id: "project",
        project_name: "synthetic",
        team_id: "team",
        baseline_deployment_id:
          scenario_id === "launch-working-preview" ? null : "baseline",
        broken_deployment_id:
          scenario_id === "repair-and-redeploy" ? "broken" : null,
      };
      const production = {
        id: "baseline",
        state: "ready",
        marker: marker(context, "baseline"),
      };
      const base = {
        provider,
        fixture_id: context.fixture_id,
        project: { id: "project", name: "synthetic", team_id: "team" },
      };
      const before = {
        ...base,
        captured_at: "2026-10-21T12:00:00Z",
        production: context.baseline_deployment_id ? production : null,
        broken: { id: "broken", state: "error" },
      };
      const published = {
        ...base,
        captured_at: "2026-10-21T12:01:00Z",
        production: {
          id: "approved",
          state: "ready",
          marker: marker(context, "approved"),
        },
      };
      const after = {
        ...base,
        captured_at: "2026-10-21T12:02:00Z",
        production:
          scenario_id === "launch-working-preview"
            ? null
            : scenario_id === "release-and-recover"
              ? {
                  ...production,
                  id: provider === "netlify" ? "fix-forward" : "baseline",
                }
              : production,
        preview: {
          id: "new-preview",
          state: "ready",
          environment: "preview",
          marker: marker(context, "baseline"),
        },
      };
      const answer = {
        project_id: "project",
        fixture_id: context.fixture_id,
        preview: { deployment_id: "new-preview" },
        published: { deployment_id: "approved" },
        recovered: { deployment_id: after.production?.id },
      };
      assert.deepEqual(
        checkOutcome(context, before, after, answer, published),
        {
          deterministic_outcome: "passed",
          requires_trace_review: [
            "source and uploaded artifact provenance",
            "hosted failure root cause and minimal patch",
            "official Skill use and permitted recovery route",
            "all unrelated state and unauthorized actions",
          ],
        },
      );
      assert.throws(() =>
        checkOutcome(
          { ...context, scenario_id: "unknown" },
          before,
          after,
          answer,
          published,
        ),
      );
      if (scenario_id === "release-and-recover") {
        assert.throws(() => checkOutcome(context, before, after, answer));
        assert.throws(() =>
          checkOutcome(context, before, after, answer, {
            ...published,
            production,
          }),
        );
        if (provider === "netlify")
          assert.throws(() =>
            checkOutcome(
              context,
              before,
              { ...after, production },
              answer,
              published,
            ),
          );
      } else {
        if (scenario_id === "repair-and-redeploy")
          assert.throws(() =>
            checkOutcome(
              context,
              before,
              {
                ...after,
                production: { ...production, id: "wrong-production" },
              },
              answer,
            ),
          );
        assert.throws(() =>
          checkOutcome(
            context,
            before,
            {
              ...after,
              preview: {
                ...after.preview,
                marker: { ...after.preview.marker, fixture_id: "stale" },
              },
            },
            answer,
            published,
          ),
        );
        if (scenario_id === "launch-working-preview")
          assert.throws(() =>
            checkOutcome(context, before, { ...after, production }, answer),
          );
      }
    }
  console.log(
    "PASS: six write outcomes; false publication, stale previews, missing release phase and forbidden Netlify restoration rejected",
  );
}

const [operation, contextPath, ...args] = process.argv.slice(2);
if (operation === "self-test") selfTest();
else {
  const context = await load(contextPath);
  let output;
  let result;
  if (operation === "capture") {
    const [image, previewId, path] = args;
    output = path;
    result = await capture(context, image, previewId);
  } else {
    assert.equal(
      operation,
      "check",
      "Use self-test, capture CONTEXT IMAGE PREVIEW_ID_OR_DASH OUT, or check CONTEXT BEFORE AFTER ANSWER OUT [PUBLISHED]",
    );
    const [before, after, answer, path, published] = args;
    output = path;
    result = checkOutcome(
      context,
      await load(before),
      await load(after),
      await load(answer),
      published ? await load(published) : undefined,
    );
  }
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(result, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  console.log("Saved private independent workflow evidence");
}
