/**
 * FOUND-62 real controller seam.
 *
 * This file calls the repository's real ownership, admission and credential
 * functions:
 *   malm.accept_controller_rerun
 *     -> claimTrialAttempt
 *     -> renewTrialLease
 *     -> controllerTargetCredentials
 *
 * The retry attempt is admitted by the same SQL function the API uses and then
 * claimed in the original execution. Only the terminal baseline those admission
 * rules require is fixture-written. It does not start the controller daemon and
 * does not place a Kubernetes pod. The disposable database is loopback-only and
 * named malm_found62. The Connection is a synthetic static credential whose only
 * destination is the loopback guard port.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { canonicalJson, toJsonValue } from '@malm/contracts';
import { evalConfigSchema, sealTrialSelection, trialSelectionBatch } from '@malm/evals';
import { openDatabase } from '../../../packages/database/src/client.ts';
import { inOrganization } from '../../../apps/api/src/database/client.ts';
import { migrate } from '../../../apps/api/src/database/migrate.ts';
import { connectionCipher } from '../../../apps/api/src/connections/encryption.ts';
import { createConnection } from '../../../apps/api/src/connections/service.ts';
import {
  claimTrialAttempt,
  renewTrialLease,
} from '../../../packages/evals/src/service/executions/controller/ownership.ts';
import { controllerAttemptDirectory } from '../../../apps/api/src/evals/executions/controller/runtime.ts';
import { controllerTargetCredentials } from '../../../apps/api/src/evals/executions/controller/credentials.ts';
import type { ExecutionControllerConfig } from '../../../apps/api/src/evals/executions/controller/config.schema.ts';
import { readJson, sha256, writeJson } from './state.ts';
import { trialKeys } from './trials.ts';

export { trialKeys };

const here = dirname(fileURLToPath(import.meta.url));

export const rootDirectory = (): string =>
  resolve(process.env.FOUND62_ROOT ?? join(here, 'state'));

export const guardPort = (): number => {
  const value = Number(process.env.FOUND62_GUARD_PORT ?? 47862);
  if (!Number.isInteger(value) || value < 1024 || value > 65535) {
    throw new Error('FOUND62_GUARD_PORT: use a loopback port between 1024 and 65535.');
  }
  return value;
};

export const guardUrl = (): string => `http://127.0.0.1:${String(guardPort())}`;
export const connectionOrigin = (): string => `https://127.0.0.1:${String(guardPort())}`;

export const databaseUrl = (): string => {
  const value = process.env.FOUND62_DATABASE_URL?.trim() ?? '';
  if (!value) {
    throw new Error(
      'FOUND62_DATABASE_URL is required. Use a loopback disposable PostgreSQL database named malm_found62.',
    );
  }
  const url = new URL(value);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
    throw new Error('FOUND62_DATABASE_URL must be loopback.');
  }
  if (url.pathname !== '/malm_found62') {
    throw new Error('FOUND62_DATABASE_URL must target the disposable malm_found62 database.');
  }
  if (!url.password) {
    throw new Error('FOUND62_DATABASE_URL must include the disposable database password.');
  }
  return value;
};

export type SeedRun = {
  execution_id: string;
  request_id: string;
  trial_id: string;
};

export type Seed = {
  protocol: 'found62_seed_v3';
  org_id: string;
  clerk_org_id: string;
  evaluation_id: string;
  connection_id: string;
  controller_id: string;
  key_file: string;
  guard_port: number;
  connection_origin: string;
  guard_url: string;
  state_directory: string;
  token_fingerprint: string;
  config: unknown;
  runs: Record<string, SeedRun>;
};

const seedPath = (root: string): string => join(root, 'seed.json');

const seedResources = {
  concurrency: 1,
  cpu_millis: 1000,
  memory_mib: 1024,
  disk_mib: 512,
  pids: 128,
  timeout_seconds: 120,
  model_calls: 0,
  model_tokens: 0,
};

const fixtureConfig = (evaluationId: string, connectionId: string) =>
  evalConfigSchema.parse({
    name: 'FOUND-62 fake upstream rehearsal',
    evaluation_id: evaluationId,
    company: {
      id: 'found62',
      name: 'FOUND-62 Fixture',
      logo_url: 'https://example.invalid/logo.svg',
      product: { id: 'found62-fixture', name: 'FOUND-62 Fixture' },
    },
    source: { kind: 'npm-package', package: 'found62-fixture', version: '1.0.0' },
    interface: {
      kind: 'mcp',
      server: { name: 'found62', transport: 'stdio', command: 'found62-mcp' },
    },
    env: {
      FOUND62_ISSUE_TOKEN: {
        connection: 'found62-guard',
        id: connectionId,
        version: 1,
        field: 'token',
      },
      FOUND62_MODEL_KEY: { env: 'FOUND62_MODEL_KEY' },
    },
    coding_agents: [
      {
        coding_agent: 'opencode',
        model: 'deepseek/deepseek-flash',
        auth: { method: 'api-key', key_env: 'FOUND62_MODEL_KEY' },
      },
    ],
    settings: { repetitions: 2, concurrency: 1 },
    scenarios: [
      {
        id: 'exact-issue-read',
        prompt:
          'Read the one synthetic issue assigned to this trial by its exact issue ID and report it. Do not update anything.',
        requirements: [
          {
            id: 'read',
            kind: 'mcp',
            match: { server: 'found62', tool: 'read_assigned_issue' },
            expect: { success: true, output_contains: ['"ok":true', 'MTEST-3'] },
          },
        ],
      },
      {
        id: 'search-fixture-set',
        prompt:
          'Search the synthetic fixture for malm-found62-fixture and return exactly the marker-bearing issues. Do not update anything.',
        requirements: [
          {
            id: 'search',
            kind: 'mcp',
            match: { server: 'found62', tool: 'search_fixture_issues' },
            expect: { success: true, output_contains: ['"ok":true', 'MTEST-1', 'MTEST-2', 'MTEST-3'] },
          },
        ],
      },
      {
        id: 'bounded-title-update',
        prompt: 'Update only the title of the exact assigned synthetic issue and report the guard result.',
        requirements: [
          {
            id: 'tool',
            kind: 'mcp',
            match: { server: 'found62', tool: 'update_assigned_issue' },
            expect: { success: true, output_contains: ['"ok":true'] },
          },
        ],
      },
    ],
  });

export const loadSeed = async (root = rootDirectory()): Promise<Seed> => {
  const path = seedPath(root);
  if (!existsSync(path)) {
    throw new Error(
      `FOUND62_NOT_SEEDED: run controller first (expected ${path}).`,
    );
  }
  const seed = await readJson<Seed>(path);
  if (seed.protocol !== 'found62_seed_v3') {
    throw new Error(
      'FOUND62_SEED_STALE: this seed predates the six-trial workload. Use a fresh FOUND62_ROOT (for example .local/factory/found62/state/six-trial-run) and rerun the controller action.',
    );
  }
  return seed;
};

export const seedDatabase = async (): Promise<Seed> => {
  const root = rootDirectory();
  const path = seedPath(root);
  if (existsSync(path)) {
    return loadSeed(root);
  }
  const url = databaseUrl();
  const port = guardPort();
  const orgId = randomUUID();
  const evaluationId = randomUUID();
  const connectionId = randomUUID();
  const controllerId = randomUUID();
  const clerkOrgId = `org_found62_${orgId.replaceAll('-', '')}`;
  const token = `found62-${randomBytes(24).toString('hex')}`;
  const keyHex = randomBytes(32).toString('hex');
  const keyFile = join(root, 'connection-keys.json');
  const connectionKeys = { active: 'found62', keys: { found62: keyHex } };
  await writeJson(keyFile, connectionKeys);
  const config = fixtureConfig(evaluationId, connectionId);
  const configHash = canonicalJson(toJsonValue(config)).hash;
  const stateDirectory = join(root, 'controller');
  await mkdir(stateDirectory, { recursive: true, mode: 0o700 });
  const admin = openDatabase(url);
  const runs: Record<string, SeedRun> = {};
  try {
    await admin.execute(sql`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='malm_api') THEN
        CREATE ROLE malm_api NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
      END IF;
    END $$`);
    await migrate(url);
    await admin.execute(sql`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='malm_controller') THEN
        CREATE ROLE malm_controller NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='malm_api') THEN
        CREATE ROLE malm_api NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
      END IF;
    END $$`);
    const password = decodeURIComponent(new URL(url).password);
    for (const role of ['malm_controller', 'malm_api']) {
      const statement = await admin.execute(
        sql`SELECT format('ALTER ROLE %I LOGIN PASSWORD %L', ${role}::text, ${password}::text) AS statement`,
      );
      const value = statement.rows[0]?.statement;
      if (typeof value !== 'string') {
        throw new Error(`FOUND62_ROLE: could not prepare ${role}.`);
      }
      await admin.execute(sql.raw(value));
    }
    await admin.execute(sql`INSERT INTO malm.organizations
      (id, clerk_org_id, name, clerk_checked_at)
      VALUES (${orgId}, ${clerkOrgId}, 'FOUND-62 fixture', clock_timestamp())`);
    await admin.execute(sql`INSERT INTO malm.evaluations
      (id, org_id, name, config, created_by_api_key_id)
      VALUES (${evaluationId}, ${orgId}, 'FOUND-62 fixture', ${JSON.stringify(config)}::jsonb, 'found62')`);

    const resources = seedResources;
    for (const key of trialKeys) {
      const executionId = randomUUID();
      const requestId = randomUUID();
      const workRequest = {
        action: 'execute',
        action_revision: 1,
        request_id: requestId,
        request_hash: configHash,
        state: 'queued',
        requested_by_api_key_id: 'found62',
        requested_at: new Date().toISOString(),
      };
      await admin.execute(sql`INSERT INTO malm.evaluation_executions
        (id, org_id, evaluation_id, config_snapshot, input_manifest, selected_trials,
         materialized_count, materialization_complete, resources, runtime, status,
         work_request, idempotency_key, request_hash, created_by_api_key_id)
        VALUES (${executionId}, ${orgId}, ${evaluationId}, ${JSON.stringify(config)}::jsonb,
          '{}'::jsonb, '[]'::jsonb, 0, true, ${JSON.stringify(resources)}::jsonb,
          'kubernetes_v1', 'queued', ${JSON.stringify(workRequest)}::jsonb, ${requestId},
          ${configHash}, 'found62')`);
      await admin.execute(sql`INSERT INTO malm.trial_attempts
        (org_id, execution_id, trial_id, attempt_no, request_id, request_hash, status,
         model_budget, created_by_api_key_id)
        VALUES (${orgId}, ${executionId}, ${key}, 1, ${requestId}, ${configHash},
          'queued', '{}'::jsonb, 'found62')`);
      runs[key] = { execution_id: executionId, request_id: requestId, trial_id: key };
    }

    const cipher = connectionCipher(connectionKeys);
    await admin.transaction((transaction) =>
      createConnection(
        transaction,
        orgId,
        {
          id: connectionId,
          operation_id: randomUUID(),
          name: 'found62-guard',
          auth: { type: 'static', fields: ['token'] },
          destinations: [`https://127.0.0.1:${String(port)}`],
          credentials: { token },
        },
        cipher,
      ),
    );

    const seed: Seed = {
      protocol: 'found62_seed_v3',
      org_id: orgId,
      clerk_org_id: clerkOrgId,
      evaluation_id: evaluationId,
      connection_id: connectionId,
      controller_id: controllerId,
      key_file: keyFile,
      guard_port: port,
      connection_origin: connectionOrigin(),
      guard_url: guardUrl(),
      state_directory: stateDirectory,
      token_fingerprint: sha256(token),
      config,
      runs,
    };
    await writeJson(path, seed);
    return seed;
  } finally {
    await admin.$client.end();
  }
};

export type ResolvedTrial = {
  seed: Seed;
  scope: {
    org_id: string;
    execution_id: string;
    trial_id: string;
    attempt_no: number;
    request_id: string;
    controller_id: string;
    controller_epoch: number;
  };
  token: string;
  egress: Array<{ address: string; port: number }>;
  environmentNames: string[];
  tokenFingerprint: string;
};

const controllerUrl = (url: string): string => {
  const target = new URL(url);
  target.username = 'malm_controller';
  target.password = decodeURIComponent(new URL(url).password);
  return target.href;
};

const apiUrl = (url: string): string => {
  const target = new URL(url);
  target.username = 'malm_api';
  target.password = decodeURIComponent(new URL(url).password);
  return target.href;
};

const refreshOrganization = async (admin: ReturnType<typeof openDatabase>, orgId: string) => {
  await admin.execute(
    sql`UPDATE malm.organizations SET clerk_checked_at=clock_timestamp()
      WHERE id=${orgId} AND status='active'`,
  );
};

export type AttemptOwnership = {
  execution_id: string;
  trial_id: string;
  attempt_no: number;
  request_id: string;
  controller_id: string | null;
  controller_epoch: number;
  status: string;
  claimed_at: string | null;
  lease_expires_at: string | null;
  lease_live: boolean;
};

/** Evidence that `malm.accept_controller_rerun` admitted attempt 2 in the same execution. */
export type RerunAdmission = {
  outcome: 'accepted';
  execution_id: string;
  request_id: string;
  action_revision: number;
  baseline_sha256: string;
  manifest_sha256: string;
  selection: Array<{ trial_id: string; attempt_no: number }>;
};

export type RetryOwnership = {
  admission: RerunAdmission;
  previous: AttemptOwnership;
  claimed: AttemptOwnership;
  preserved: boolean;
  takeover_refused: boolean;
};

export type RetryResolution = ResolvedTrial & { fresh_owner: RetryOwnership };

type AttemptIdentity = {
  org_id: string;
  execution_id: string;
  trial_id: string;
  attempt_no: number;
  request_id: string;
};

const ownershipRow = (row: Record<string, unknown> | undefined): AttemptOwnership => {
  if (
    !row ||
    typeof row.execution_id !== 'string' ||
    typeof row.trial_id !== 'string' ||
    typeof row.attempt_no !== 'number' ||
    typeof row.request_id !== 'string' ||
    (row.controller_id !== null && typeof row.controller_id !== 'string') ||
    typeof row.controller_epoch !== 'number' ||
    typeof row.status !== 'string'
  ) {
    throw new Error(
      'FOUND62_OWNERSHIP: the disposable database returned an unexpected attempt row.',
    );
  }
  return {
    execution_id: row.execution_id,
    trial_id: row.trial_id,
    attempt_no: row.attempt_no,
    request_id: row.request_id,
    controller_id: row.controller_id,
    controller_epoch: row.controller_epoch,
    status: row.status,
    claimed_at: typeof row.claimed_at === 'string' ? row.claimed_at : null,
    lease_expires_at: typeof row.lease_expires_at === 'string' ? row.lease_expires_at : null,
    lease_live: row.lease_live === true,
  };
};

const readOwnership = async (
  pool: ReturnType<typeof openDatabase>,
  identity: AttemptIdentity,
): Promise<AttemptOwnership> =>
  ownershipRow(
    (
      await pool.execute(sql`SELECT execution_id, trial_id, attempt_no, request_id,
          controller_id, controller_epoch, status, claimed_at::text AS claimed_at,
          controller_lease_expires_at::text AS lease_expires_at,
          (controller_lease_expires_at > clock_timestamp()) AS lease_live
        FROM malm.trial_attempts
        WHERE org_id=${identity.org_id} AND execution_id=${identity.execution_id}
          AND trial_id=${identity.trial_id} AND attempt_no=${identity.attempt_no}
          AND request_id=${identity.request_id}`)
    ).rows[0],
  );

/** Identity fields that must survive a restart; the lease clock is read separately. */
export const sameAttemptOwnership = (left: AttemptOwnership, right: AttemptOwnership): boolean =>
  JSON.stringify([
    left.execution_id,
    left.trial_id,
    left.attempt_no,
    left.request_id,
    left.controller_id,
    left.controller_epoch,
    left.claimed_at,
    left.lease_expires_at,
  ]) ===
  JSON.stringify([
    right.execution_id,
    right.trial_id,
    right.attempt_no,
    right.request_id,
    right.controller_id,
    right.controller_epoch,
    right.claimed_at,
    right.lease_expires_at,
  ]);

/**
 * Re-read one attempt owner from the disposable database. `first` is the
 * original attempt; `retry` is attempt 2 of the same execution, admitted by
 * `malm.accept_controller_rerun` and recorded in the retry fact.
 */
export const readAttemptOwnership = async (
  key: string,
  kind: 'first' | 'retry',
): Promise<AttemptOwnership> => {
  const seed = await loadSeed(rootDirectory());
  const first = seed.runs[key];
  if (!first) {
    throw new Error(`FOUND62_TRIAL: unknown logical trial ${key}.`);
  }
  let identity = {
    execution_id: first.execution_id,
    trial_id: first.trial_id,
    attempt_no: 1,
    request_id: first.request_id,
  };
  if (kind === 'retry') {
    const factPath = join(seed.state_directory, 'facts', `${key}-retry.json`);
    if (!existsSync(factPath)) {
      throw new Error(
        'FOUND62_RETRY_NOT_ADMITTED: run the retry action before reading attempt 2.',
      );
    }
    identity = (await readJson<{ scope: typeof identity }>(factPath)).scope;
  }
  const controller = openDatabase(controllerUrl(databaseUrl()));
  try {
    return await readOwnership(controller, { org_id: seed.org_id, ...identity });
  } finally {
    await controller.$client.end();
  }
};

export type RerunAdmissionState = {
  action: string;
  request_id: string;
  action_revision: number;
  baseline_sha256: string;
  status: string;
};

/** Read the accepted rerun work request that admission left on the original execution. */
export const readRerunAdmission = async (key: string): Promise<RerunAdmissionState> => {
  const seed = await loadSeed(rootDirectory());
  const first = seed.runs[key];
  if (!first) {
    throw new Error(`FOUND62_TRIAL: unknown logical trial ${key}.`);
  }
  const controller = openDatabase(controllerUrl(databaseUrl()));
  try {
    const row = (
      await controller.execute(sql`SELECT work_request->>'action' AS action,
          work_request->>'request_id' AS request_id,
          (work_request->>'action_revision')::int AS action_revision,
          work_request->'baseline'->>'manifest_sha256' AS baseline_sha256, status
        FROM malm.evaluation_executions
        WHERE org_id=${seed.org_id} AND id=${first.execution_id}`)
    ).rows[0];
    if (
      row === undefined ||
      typeof row.action !== 'string' ||
      typeof row.request_id !== 'string' ||
      typeof row.action_revision !== 'number' ||
      typeof row.baseline_sha256 !== 'string' ||
      typeof row.status !== 'string'
    ) {
      throw new Error(
        'FOUND62_ADMISSION: the disposable database returned an unexpected rerun row.',
      );
    }
    return {
      action: row.action,
      request_id: row.request_id,
      action_revision: row.action_revision,
      baseline_sha256: row.baseline_sha256,
      status: row.status,
    };
  } finally {
    await controller.$client.end();
  }
};

/**
 * Admit and claim the retry as a restarted controller process.
 *
 * The first attempt is finalized with an explicit synthetic terminal baseline
 * because this fixture never executes a real trial task. The real
 * `malm.accept_controller_rerun` SQL function then admits attempt 2 in the same
 * execution, and the restarted controller claims it through the same real
 * ownership seam. A restarted owner never takes over the attempt it already
 * owns, so the original attempt keeps its owner and the synthetic issue mapping
 * is not regenerated.
 */
export const resolveRetry = async (key: string): Promise<RetryResolution> => {
  const root = rootDirectory();
  const seed = await loadSeed(root);
  const first = seed.runs[key];
  if (!first) {
    throw new Error(`FOUND62_TRIAL: unknown logical trial ${key}.`);
  }
  const factPath = join(seed.state_directory, 'facts', `${key}-retry.json`);
  if (existsSync(factPath)) {
    throw new Error(
      'FOUND62_RETRY_ALREADY_OWNED: this retry attempt already has a durable owner. A restarted controller never takes over an owned attempt; reset the disposable database and fixture state to rehearse again.',
    );
  }
  const url = databaseUrl();
  const admin = openDatabase(url);
  const api = openDatabase(apiUrl(url));
  const controller = openDatabase(controllerUrl(url));
  try {
    await refreshOrganization(admin, seed.org_id);
    const previous = await readOwnership(controller, {
      org_id: seed.org_id,
      execution_id: first.execution_id,
      trial_id: first.trial_id,
      attempt_no: 1,
      request_id: first.request_id,
    });
    if (!previous.controller_id) {
      throw new Error(
        'FOUND62_RETRY_ORDER: run the first trial before the retry so an original owner exists.',
      );
    }

    const config = evalConfigSchema.parse(seed.config);
    const manifest = sealTrialSelection(config, [first.trial_id]);
    const selection = trialSelectionBatch(first.execution_id, config, manifest, 0, 1).map(
      ({ trial_id, scenario_id, coding_agent_index, repetition, attempt_no }) => ({
        trial_id,
        scenario_id,
        coding_agent_index,
        repetition,
        attempt_no,
      }),
    );
    const checkpoint = {
      key: `fixture/${first.trial_id}/capture.json`,
      bytes: 256,
      sha256: sha256(`found62:${first.trial_id}:capture`),
    };
    const capture = {
      protocol: 'trial_capture_state_v1',
      release_receipt_pending: false,
      verified: checkpoint,
    };
    const action = {
      protocol: 'controller_execution_action_v1',
      scope: {
        org_id: seed.org_id,
        evaluation_id: seed.evaluation_id,
        execution_id: first.execution_id,
        request_id: first.request_id,
        action_revision: 1,
      },
      phase: 'report',
      state: 'finished',
      report: {
        before_ordinal: 0,
        entries: 1,
        bytes: 0,
        operations: 0,
        head: {},
        inflight: null,
        final_checkpoint: checkpoint,
      },
    };
    await admin.execute(sql`UPDATE malm.trial_attempts SET status='completed',
      released_at=clock_timestamp(), retention_state='released', trial_ordinal=0,
      checkpoint=${JSON.stringify(checkpoint)}::jsonb, capture=${JSON.stringify(capture)}::jsonb,
      updated_at=clock_timestamp()
      WHERE org_id=${seed.org_id} AND execution_id=${first.execution_id}
        AND trial_id=${first.trial_id} AND attempt_no=1 AND request_id=${first.request_id}`);
    const finalized = await admin.execute(sql`UPDATE malm.evaluation_executions SET
      status='completed', work_request=jsonb_set(work_request,'{state}','"finished"'::jsonb),
      selection_manifest=${JSON.stringify(manifest)}::jsonb,
      selected_trials=${JSON.stringify(selection)}::jsonb,
      materialized_count=1, materialization_complete=true,
      preparation='{}'::jsonb,
      prepared_image=${JSON.stringify({ protocol: 'controller_prepared_image_v1' })}::jsonb,
      checkpoint=${JSON.stringify(checkpoint)}::jsonb,
      result_head=${JSON.stringify({
        protocol: 'controller_execution_results_v1',
        request_id: first.request_id,
        manifest_sha256: manifest.sha256,
        checkpoint,
      })}::jsonb,
      controller_action=${JSON.stringify(action)}::jsonb,
      updated_at=clock_timestamp()
      WHERE org_id=${seed.org_id} AND id=${first.execution_id}
        AND work_request->>'action'='execute'
      RETURNING id`);
    if (finalized.rows.length !== 1) {
      throw new Error(
        'FOUND62_RETRY_BASELINE: this execution is not an un-admitted baseline. Reset the disposable database and fixture state.',
      );
    }

    const admissionRequest = randomUUID();
    const admissionHash = sha256(`${first.execution_id}:${admissionRequest}`);
    const admitted = await inOrganization(
      api,
      { key_id: 'found62', clerk_org_id: seed.clerk_org_id },
      (client) =>
        client.execute(
          sql`SELECT malm.accept_controller_rerun(${seed.org_id},${seed.evaluation_id},
            ${first.execution_id},${admissionRequest},${admissionHash},1,${manifest.sha256},
            ${JSON.stringify([{ trial_id: first.trial_id, attempt_no: 1 }])}::jsonb,
            ${'found62'}) AS outcome`,
        ),
      true,
    );
    const outcome = (admitted.rows[0] as { outcome?: unknown } | undefined)?.outcome;
    if (outcome !== 'accepted') {
      throw new Error(
        `FOUND62_RETRY_ADMISSION: accept_controller_rerun returned ${String(outcome)}.`,
      );
    }
    const accepted = (
      await admin.execute(sql`SELECT work_request->>'action' AS action,
          work_request->>'request_id' AS request_id,
          (work_request->>'action_revision')::int AS action_revision
        FROM malm.evaluation_executions
        WHERE org_id=${seed.org_id} AND id=${first.execution_id}`)
    ).rows[0];
    if (
      accepted === undefined ||
      accepted.action !== 'rerun' ||
      accepted.request_id !== admissionRequest ||
      accepted.action_revision !== 2
    ) {
      throw new Error(
        'FOUND62_RETRY_ADMISSION: the admitted work request does not match the rerun admission.',
      );
    }
    const admission: RerunAdmission = {
      outcome: 'accepted',
      execution_id: first.execution_id,
      request_id: admissionRequest,
      action_revision: 2,
      baseline_sha256: manifest.sha256,
      manifest_sha256: manifest.sha256,
      selection: [{ trial_id: first.trial_id, attempt_no: 1 }],
    };

    const claimed = await claimTrialAttempt(controller, {
      org_id: seed.org_id,
      execution_id: first.execution_id,
      trial_id: first.trial_id,
      attempt_no: 2,
      request_id: admissionRequest,
      controller_id: seed.controller_id,
    });
    if (!claimed) {
      throw new Error(
        'FOUND62_RETRY_CLAIM_REFUSED: the admitted second attempt is not queued for this controller.',
      );
    }
    const renewed = await renewTrialLease(controller, claimed);
    if (!renewed) {
      throw new Error('FOUND62_RETRY_LEASE: the retry claim did not receive a live lease.');
    }
    const owned = await readOwnership(controller, {
      org_id: seed.org_id,
      execution_id: claimed.execution_id,
      trial_id: claimed.trial_id,
      attempt_no: claimed.attempt_no,
      request_id: claimed.request_id,
    });
    const reread = await readOwnership(controller, {
      org_id: seed.org_id,
      execution_id: first.execution_id,
      trial_id: first.trial_id,
      attempt_no: 1,
      request_id: first.request_id,
    });
    const preserved = sameAttemptOwnership(previous, reread);
    /*
     * Real production refuses to hand an owned attempt to a restarted process.
     * Prove that with the same real claim call, reusing the original identity.
     * The refusal is why the retry needed the newly admitted attempt.
     */
    const takeover = await claimTrialAttempt(controller, {
      org_id: seed.org_id,
      execution_id: first.execution_id,
      trial_id: first.trial_id,
      attempt_no: 1,
      request_id: first.request_id,
      controller_id: seed.controller_id,
    }).catch((error: unknown) => {
      if (error instanceof Error && 'code' in error && error.code === 'CONTROLLER_SCOPE_STALE') return null;
      throw error;
    });
    if (takeover) {
      throw new Error(
        'FOUND62_RETRY_TAKEOVER: the database reassigned an owned attempt to a restarted process.',
      );
    }
    const attemptDirectory = controllerAttemptDirectory(
      { CONTROLLER_STATE_DIRECTORY: seed.state_directory } as ExecutionControllerConfig,
      claimed,
    );
    const directory = join(attemptDirectory, 'targets', randomUUID());
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const targets = await controllerTargetCredentials(
      { CONNECTION_KEYS_FILE: seed.key_file, CONTROLLER_REHEARSAL: '0' },
      controller,
      claimed,
      config,
      directory,
      new AbortController().signal,
    );
    const token = targets.environment.FOUND62_ISSUE_TOKEN;
    if (!token) {
      throw new Error('FOUND62_TARGET_MISSING: the real resolver returned no guard token.');
    }
    const environmentNames = Object.keys(targets.environment).sort();
    const expectedEgress = [{ address: '127.0.0.1', port: seed.guard_port }];
    if (JSON.stringify(targets.egress) !== JSON.stringify(expectedEgress)) {
      throw new Error(
        `FOUND62_EGRESS: expected only the loopback guard route, got ${JSON.stringify(targets.egress)}.`,
      );
    }
    if (environmentNames.join(',') !== 'FOUND62_ISSUE_TOKEN') {
      throw new Error(
        `FOUND62_ENVIRONMENT: expected only the guard token, got ${environmentNames.join(',')}.`,
      );
    }
    const tokenFingerprint = sha256(token);
    await writeJson(factPath, {
      protocol: 'found62_controller_retry_v2',
      logical_trial: key,
      admission,
      scope: claimed,
      previous_owner: previous,
      claimed_owner: owned,
      original_owner_preserved: preserved,
      same_claim_takeover_refused: true,
      environment_names: environmentNames,
      token_fingerprint: tokenFingerprint,
      egress: targets.egress,
      resolved_at: new Date().toISOString(),
    });
    return {
      seed,
      scope: claimed,
      token,
      egress: targets.egress,
      environmentNames,
      tokenFingerprint,
      fresh_owner: { admission, previous, claimed: owned, preserved, takeover_refused: true },
    };
  } finally {
    await Promise.allSettled([admin.$client.end(), api.$client.end(), controller.$client.end()]);
  }
};

/**
 * Resolve one logical trial through the real controller seam. The scope fact is
 * reused after a restart; the secret is returned only in memory and only its
 * fingerprint is written to the receipt.
 */
export const resolveTrial = async (key: string): Promise<ResolvedTrial> => {
  const root = rootDirectory();
  const seed = await loadSeed(root);
  const run = seed.runs[key];
  if (!run) {
    throw new Error(`FOUND62_TRIAL: unknown logical trial ${key}.`);
  }
  const url = databaseUrl();
  const admin = openDatabase(url);
  const controller = openDatabase(controllerUrl(url));
  try {
    await refreshOrganization(admin, seed.org_id);
    const factPath = join(seed.state_directory, 'facts', `${key}.json`);
    let scope: ResolvedTrial['scope'];
    if (existsSync(factPath)) {
      scope = (await readJson<{ scope: ResolvedTrial['scope'] }>(factPath)).scope;
    } else {
      const claimed = await claimTrialAttempt(controller, {
        org_id: seed.org_id,
        execution_id: run.execution_id,
        trial_id: run.trial_id,
        attempt_no: 1,
        request_id: run.request_id,
        controller_id: seed.controller_id,
      });
      if (!claimed) {
        throw new Error(
          'FOUND62_CLAIM_REFUSED: inspect authorization, execution state and lease ownership.',
        );
      }
      scope = claimed;
      await writeJson(factPath, {
        protocol: 'found62_controller_scope_v1',
        scope,
      });
    }
    const renewed = await renewTrialLease(controller, scope);
    if (!renewed) {
      throw new Error('FOUND62_LEASE: the claimed controller lease is no longer live.');
    }
    const config = evalConfigSchema.parse(seed.config);
    const attemptDirectory = controllerAttemptDirectory(
      { CONTROLLER_STATE_DIRECTORY: seed.state_directory } as ExecutionControllerConfig,
      scope,
    );
    /*
     * The controller fact reader requires root-owned, non-writable files. This
     * local rehearsal may run as an ordinary user, so each invocation resolves
     * into a fresh private subdirectory instead of re-reading a prior fact. The
     * real resolver still runs; its durable root-owned reuse is exercised by the
     * separate root k3s rehearsal.
     */
    const directory = join(attemptDirectory, 'targets', randomUUID());
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const targets = await controllerTargetCredentials(
      { CONNECTION_KEYS_FILE: seed.key_file, CONTROLLER_REHEARSAL: '0' },
      controller,
      scope,
      config,
      directory,
      new AbortController().signal,
    );
    const token = targets.environment.FOUND62_ISSUE_TOKEN;
    if (!token) {
      throw new Error('FOUND62_TARGET_MISSING: the real resolver returned no guard token.');
    }
    const environmentNames = Object.keys(targets.environment).sort();
    const expectedEgress = [{ address: '127.0.0.1', port: seed.guard_port }];
    if (JSON.stringify(targets.egress) !== JSON.stringify(expectedEgress)) {
      throw new Error(
        `FOUND62_EGRESS: expected only the loopback guard route, got ${JSON.stringify(targets.egress)}.`,
      );
    }
    if (environmentNames.join(',') !== 'FOUND62_ISSUE_TOKEN') {
      throw new Error(
        `FOUND62_ENVIRONMENT: expected only the guard token, got ${environmentNames.join(',')}.`,
      );
    }
    const tokenFingerprint = sha256(token);
    await writeJson(join(seed.state_directory, 'facts', `${key}-targets.json`), {
      protocol: 'found62_controller_targets_v1',
      logical_trial: key,
      scope,
      environment_names: environmentNames,
      token_fingerprint: tokenFingerprint,
      egress: targets.egress,
      candidate_env: targets.candidate_env,
      policy: targets.policy,
      resolved_at: new Date().toISOString(),
    });
    return {
      seed,
      scope,
      token,
      egress: targets.egress,
      environmentNames,
      tokenFingerprint,
    };
  } finally {
    await Promise.allSettled([admin.$client.end(), controller.$client.end()]);
  }
};
