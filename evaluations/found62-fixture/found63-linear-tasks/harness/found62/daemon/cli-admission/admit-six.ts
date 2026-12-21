/**
 * FOUND-62 CLI-submitted six-trial workload admission, fixture-only.
 *
 * This is the companion to `admit.ts`. It submits **one** execution for the
 * complete three-scenario, two-repetition matrix through the real packaged CLI
 * and the real API, then binds each admitted trial to one synthetic issue and
 * expected title from the existing allocator.
 *
 * Real (not simulated):
 *   - the packaged CLI;
 *   - `connections add`, `eval setup` (definition + input bytes + seal) and
 *     `eval execute` without `--trial`;
 *   - the public API from tracked source with its real routes, services and
 *     database;
 *   - trial selection, concurrency and the execution resource envelope.
 *
 * Fixture-only (documented in `workload-six.md`):
 *   - the synthetic identity verifier injected through `buildServers`;
 *   - the issue/title allocator and the per-attempt credential bindings;
 *   - the controller-owned guard ledger, the guard's assignment claim, the fake
 *     upstream and the scripted model.
 *
 * The API submission must create the single execution and **no** attempt row.
 * The controller remains the only writer of preparation and attempts.
 *
 * Run from the repository root:
 *
 *   rtk proxy pnpm --filter @malmhq/malm build
 *   FOUND62_DAEMON_WORK=$PWD/.local/factory/found62/daemon/state-six-run \
 *   FOUND62_DATABASE_URL='postgres://postgres:found62-local@127.0.0.1:55462/malm_found62' \
 *     rtk proxy pnpm exec tsx .local/factory/found62/daemon/cli-admission/admit-six.ts
 *
 * Prerequisites and the exact sequence are in `workload-six.md`. A failed run
 * leaves its execution for evidence; move the admission state aside and use a
 * fresh database before retrying.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { chmod, copyFile, mkdir, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { ApiError, canonicalJson, toJsonValue } from '@malm/contracts';
import { evalConfigSchema, trialOrdinal } from '@malm/evals';
import { createObjectStore } from '@malm/object-storage';
import { buildServers } from '../../../../../apps/api/src/server.ts';
import { openDatabase } from '../../../../../apps/api/src/database/client.ts';
import { migrate } from '../../../../../apps/api/src/database/migrate.ts';
import { loadConnectionCipher } from '../../../../../apps/api/src/connections/encryption.ts';
import { evaluationSetupConfigSchema } from '../../../../../packages/evals/src/contracts/platform/evaluation.schema.ts';
import { ensureTrial, loadState, saveState, sha256, writeJson } from '../../state.ts';
import { trialKeys } from '../../trials.ts';
import { allocationFor } from './allocations.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../../../..');
const configuredWork = process.env.FOUND62_DAEMON_WORK?.trim();
const work = configuredWork ? resolve(configuredWork) : '';
const admission = resolve(process.env.FOUND62_ADMISSION_STATE ?? join(here, 'state-six'));
const workspace = join(admission, 'workspace');
const fixtureRoot = resolve(process.env.FOUND62_ROOT ?? join(work, 'allocator'));
const planPath = join(work, 'plan.json');
const assignmentPath = join(admission, 'assignment.json');
const bindingsPath = join(admission, 'attempt-bindings.json');
const upstreamSeedPath = join(admission, 'upstream-seed.json');
const tokenPath = join(admission, 'token.json');
const apiKeyPath = join(admission, 'api-key.json');
const keyFile = join(admission, 'connection-keys.json');
const serverSource = join(work, 'found62-mcp');
const cliBin = join(repo, 'apps/cli/dist/index.js');
const apiPort = Number(process.env.FOUND62_API_PORT ?? 3100);
const SEARCH_MARKER = 'malm-found62-fixture';
const DECOY_MARKER = 'malm-found63-decoy';

type AdmittedTrial = {
  trial_id: string;
  scenario_id: string;
  coding_agent_index: number;
  repetition: number;
  attempt_no: number;
};

const databaseUrl = (): string => {
  const value = process.env.FOUND62_DATABASE_URL?.trim() ?? '';
  const url = new URL(value);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
    throw new Error('FOUND62_DATABASE_URL must be loopback (use the SSH tunnel).');
  }
  if (url.pathname !== '/malm_found62_portable_refresh' || !url.password) {
    throw new Error('FOUND62_DATABASE_URL must target malm_found62_portable_refresh with its password.');
  }
  return value;
};

const requiredWork = (): string => {
  if (!work) {
    throw new Error(
      'FOUND62_DAEMON_WORK is required: point it at a fresh daemon work directory that holds setup.json, runtime-images.json and found62-mcp. Do not reuse daemon/state evidence.',
    );
  }
  return work;
};

const run = (
  command: string,
  args: string[],
  options: { cwd?: string; stdin?: string; env?: NodeJS.ProcessEnv } = {},
) =>
  new Promise<{ stdout: string; stderr: string }>((resolveRun, rejectRun) => {
    const child = spawn(command, args, {
      cwd: options.cwd ?? repo,
      env: options.env ?? process.env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout!.setEncoding('utf8').on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr!.setEncoding('utf8').on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.once('error', rejectRun);
    child.once('close', (code) => {
      if (code !== 0) {
        rejectRun(
          new Error(
            `command failed (${String(code)}): ${command} ${args.slice(0, 2).join(' ')}; ${
              (() => {
                try {
                  const failure = JSON.parse(stdout.trim().split('\n').at(-1) ?? '{}');
                  return [failure.error?.code, failure.error?.details?.stage]
                    .filter(Boolean)
                    .join(' ');
                } catch {
                  return 'CLI returned no structured error';
                }
              })()
            }`,
          ),
        );
        return;
      }
      resolveRun({ stdout, stderr });
    });
    child.stdin!.end(options.stdin ?? '');
  });

const cli = async (args: string[], env: NodeJS.ProcessEnv, stdin?: string) => {
  const { stdout } = await run(
    process.execPath,
    [
      cliBin,
      '--json',
      '--api-origin',
      `http://127.0.0.1:${String(apiPort)}`,
      '--allow-loopback-http',
      '--profile',
      'cli-workload-six',
      ...args,
    ],
    { cwd: workspace, env, stdin },
  );
  const parsed = JSON.parse(stdout.trim().split('\n').at(-1) ?? '{}') as {
    ok?: boolean;
    data?: unknown;
  };
  if (parsed.ok !== true || parsed.data === undefined) {
    throw new Error(`CLI did not return a successful JSON result for ${args[0] ?? 'command'}.`);
  }
  return parsed.data as Record<string, unknown>;
};

const readJson = async <T>(path: string): Promise<T> =>
  JSON.parse(await readFile(path, 'utf8')) as T;

const bootstrap = async (adminUrl: string, orgId: string, clerkOrgId: string) => {
  const admin = openDatabase(adminUrl);
  try {
    await migrate(adminUrl);
    await admin.execute(sql`INSERT INTO malm.organizations
      (id, clerk_org_id, name, clerk_checked_at)
      VALUES (${orgId}, ${clerkOrgId}, 'FOUND-62 CLI six-trial fixture', clock_timestamp())`);
  } finally {
    await admin.$client.end();
  }
};

const refresh = async (adminUrl: string, orgId: string) => {
  const admin = openDatabase(adminUrl);
  try {
    await admin.execute(
      sql`UPDATE malm.organizations SET clerk_checked_at=clock_timestamp() WHERE id=${orgId}`,
    );
  } finally {
    await admin.$client.end();
  }
};

const checkConnection = async (
  adminUrl: string,
  orgId: string,
  connectionId: string,
  connectionVersion: number,
) => {
  const admin = openDatabase(adminUrl);
  try {
    const row = (
      await admin.execute(
        sql`SELECT id, version, status, auth->>'type' AS auth_type, destinations
          FROM malm.connections WHERE org_id=${orgId} AND id=${connectionId}`,
      )
    ).rows[0] as
      | {
          version?: number;
          status?: string;
          auth_type?: string;
          destinations?: string[];
        }
      | undefined;
    if (
      !row ||
      row.version !== connectionVersion ||
      row.status !== 'active' ||
      row.auth_type !== 'static' ||
      row.destinations?.length !== 1 ||
      row.destinations[0] !== 'https://mcp.linear.app'
    ) {
      throw new Error('FOUND62_CONNECTION: the CLI connection does not match the fixture pin.');
    }
    return row;
  } finally {
    await admin.$client.end();
  }
};

type ExecutionRow = {
  id: string;
  evaluation_id: string;
  runtime: string;
  status: string;
  config_snapshot: unknown;
  selected_trials: AdmittedTrial[];
  selection_manifest: { count?: number; ordinals?: number[] } | null;
  materialization_complete: boolean;
  unclaimed: boolean;
  no_action: boolean;
  resources: { concurrency?: number };
  work_request: { action?: string; request_id?: string };
};

const admittedExecution = async (
  adminUrl: string,
  orgId: string,
  evaluationId: string,
): Promise<ExecutionRow> => {
  const admin = openDatabase(adminUrl);
  try {
    const rows = (
      await admin.execute(
        sql`SELECT id, evaluation_id, runtime, status, config_snapshot, selected_trials,
            selection_manifest, materialization_complete, preparation IS NULL AS unclaimed,
            controller_action IS NULL AS no_action, resources, work_request
          FROM malm.evaluation_executions
          WHERE org_id=${orgId} AND evaluation_id=${evaluationId}`,
      )
    ).rows as ExecutionRow[];
    const attempts = (
      await admin.execute(
        sql`SELECT count(*)::int AS n FROM malm.trial_attempts
          WHERE org_id=${orgId} AND execution_id IN (
            SELECT id FROM malm.evaluation_executions
            WHERE org_id=${orgId} AND evaluation_id=${evaluationId})`,
      )
    ).rows[0] as { n?: number };
    const queued = (
      await admin.execute(
        sql`SELECT count(*)::int AS n FROM malm.evaluation_executions
          WHERE org_id=${orgId} AND runtime='kubernetes_v1'
            AND status IN ('queued','preparing','running') AND cancel_requested_at IS NULL`,
      )
    ).rows[0] as { n?: number };

    if (rows.length !== 1) {
      throw new Error(
        `FOUND62_ONE_EXECUTION: expected exactly one admitted execution, found ${String(rows.length)}. Six trials must not be simulated as six executions.`,
      );
    }
    if (attempts?.n !== 0) {
      throw new Error('FOUND62_ADMISSION_LEAK: the API submission created a trial attempt.');
    }
    const row = rows[0]!;
    if (
      row.runtime !== 'kubernetes_v1' ||
      row.status !== 'queued' ||
      row.unclaimed !== true ||
      row.no_action !== true ||
      row.materialization_complete !== false
    ) {
      throw new Error('FOUND62_ADMISSION_SHAPE: the submitted execution is not controller-owned.');
    }
    if (
      row.work_request?.action !== 'execute' ||
      typeof row.work_request?.request_id !== 'string'
    ) {
      throw new Error('FOUND62_ADMISSION_SHAPE: the execution has no initial execute request.');
    }
    if (row.resources?.concurrency !== 1) {
      throw new Error('FOUND62_SERIAL: the admitted execution concurrency must be 1.');
    }
    if (queued?.n !== 1) {
      throw new Error('FOUND62_SERIAL: exactly one unclaimed execution must be queued.');
    }
    return row;
  } finally {
    await admin.$client.end();
  }
};

const assertAdmittedMatrix = (row: ExecutionRow) => {
  const admitted = row.selected_trials;
  if (!Array.isArray(admitted) || admitted.length !== trialKeys.length) {
    throw new Error('FOUND62_MATRIX: the admitted selection is not the six-trial matrix.');
  }
  if (row.selection_manifest?.count !== trialKeys.length) {
    throw new Error('FOUND62_MATRIX: the frozen selection manifest does not count six trials.');
  }
  const parsed = evalConfigSchema.parse(row.config_snapshot);
  const ordinals = admitted.map((trial) => {
    const ordinal = trialOrdinal(parsed, trial.trial_id);
    if (ordinal === undefined || trial.attempt_no !== 1) {
      throw new Error(`FOUND62_MATRIX: ${trial.trial_id} is outside the admitted matrix.`);
    }
    return { trial, ordinal };
  });
  const canonical = [...ordinals].sort((left, right) => left.ordinal - right.ordinal);
  const ids = canonical.map((entry) => entry.trial.trial_id);
  if (
    new Set(ids).size !== trialKeys.length ||
    ids.join(',') !== [...trialKeys].join(',') ||
    canonical.map((entry) => entry.ordinal).join(',') !== '0,1,2,3,4,5'
  ) {
    throw new Error('FOUND62_MATRIX: the admitted trials are not the canonical six in order.');
  }
  return canonical.map(({ trial, ordinal }) => ({ trial, trial_ordinal: ordinal }));
};

type SeedIssue = {
  description: string;
  state: { id: string; name: string; type: string };
  team: { id: string; key: string };
  project: { id: string; name: string };
  labels: string[];
  created_at: string;
  updated_at: string;
  issue_id: string;
  identifier: string;
  title: string;
  marker: string | null;
};

const upstreamSeed = (
  trials: Array<{
    trial_id: string;
    issue_id: string;
    upstream_initial_title: string;
  }>,
) => {
  const moment = '2026-11-01T00:00:00.000Z';
  const base = {
    description: 'Synthetic FOUND-63 CLI workload issue.',
    state: { id: 'found63-state-backlog', name: 'Backlog', type: 'backlog' },
    team: { id: 'found63-team', key: 'FOUND63' },
    project: { id: 'found63-project', name: 'FOUND-63 fixture' },
    labels: [],
    created_at: moment,
    updated_at: moment,
  };
  const seed: SeedIssue[] = [
    {
      ...base,
      issue_id: 'MTEST-1',
      identifier: 'MTEST-1',
      title: '[TEST ONLY][FOUND-62] Update target A',
      description: 'Known fixture set member carrying the malm-found62-fixture marker.',
      marker: SEARCH_MARKER,
    },
    {
      ...base,
      issue_id: 'MTEST-2',
      identifier: 'MTEST-2',
      title: '[TEST ONLY][FOUND-62] Update target B',
      description: 'Known fixture set member carrying the malm-found62-fixture marker.',
      marker: SEARCH_MARKER,
    },
    {
      ...base,
      issue_id: 'MTEST-3',
      identifier: 'MTEST-3',
      title: '[TEST ONLY][FOUND-62] Exact read target',
      description: 'Known fixture set member carrying the malm-found62-fixture marker.',
      marker: SEARCH_MARKER,
    },
    {
      ...base,
      issue_id: 'MTEST-4',
      identifier: 'MTEST-4',
      title: '[TEST ONLY][FOUND-63] Search decoy',
      description: 'Carries the different malm-found63-decoy marker and must not appear in the known set.',
      marker: DECOY_MARKER,
    },
  ];
  /*
   * An assigned issue that already belongs to the known set keeps its single
   * entry; only its title becomes the trial's upstream initial title. Every
   * other assigned issue (the search trials) is added without a marker.
   */
  for (const trial of trials) {
    const known = seed.find((issue) => issue.issue_id === trial.issue_id);
    if (known) {
      known.title = trial.upstream_initial_title;
      continue;
    }
    seed.push({
      ...base,
      issue_id: trial.issue_id,
      identifier: trial.issue_id,
      title: trial.upstream_initial_title,
      description: `Synthetic FOUND-63 issue for ${trial.trial_id}.`,
      marker: null,
    });
  }
  return seed;
};

const main = async (): Promise<void> => {
  const daemonWork = requiredWork();
  const adminUrl = databaseUrl();
  if (existsSync(planPath)) {
    throw new Error(
      `FOUND62_STATE: ${planPath} already exists. Move the daemon work directory aside before a fresh admission.`,
    );
  }
  if (existsSync(join(workspace, 'eval.json'))) {
    throw new Error(
      'FOUND62_STATE: cli-admission workspace already holds an evaluation. Move the admission state aside before a fresh admission.',
    );
  }
  if (!existsSync(cliBin)) {
    throw new Error('FOUND62_CLI: build the packaged CLI with `pnpm --filter @malmhq/malm build`.');
  }
  if (!existsSync(serverSource)) {
    throw new Error('FOUND62_SERVER: run `rehearse.py server` in FOUND62_DAEMON_WORK first.');
  }
  if (!existsSync(join(daemonWork, 'setup.json'))) {
    throw new Error('FOUND62_SETUP: FOUND62_DAEMON_WORK must hold the staged setup.json.');
  }

  const endpoint = new URL(process.env.FOUND62_S3_ENDPOINT ?? 'http://127.0.0.1:59000');
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname)) {
    throw new Error('FOUND62_S3_ENDPOINT must be loopback for the disposable fixture.');
  }

  const allocation = await loadState(fixtureRoot);
  if (Object.keys(allocation.trials).length > 0) {
    throw new Error(
      'FOUND62_ALLOCATOR: the fixture allocator already holds trials. Use a fresh FOUND62_ROOT so admitted identities cannot silently inherit old assignments.',
    );
  }

  const orgId = randomUUID();
  const clerkOrgId = `org_found62_${orgId.replaceAll('-', '')}`;
  const token = `found62-${randomBytes(24).toString('hex')}`;
  const tokenFingerprint = sha256(token);
  const apiKey = `found62-api-${randomBytes(24).toString('hex')}`;
  const keys = { active: 'found62', keys: { found62: randomBytes(32).toString('hex') } };
  const controllerId = process.env.FOUND62_CONTROLLER_ID?.trim() || randomUUID();
  const stateDirectory = resolve(
    process.env.FOUND62_CONTROLLER_STATE ?? '/var/lib/malm-controller',
  );
  if (stateDirectory !== '/var/lib/malm-controller' && basename(stateDirectory) !== controllerId) {
    throw new Error(
      'FOUND62_CONTROLLER_STATE: a non-canonical state root must be named with the controller ID.',
    );
  }
  await writeJson(keyFile, keys);
  await writeJson(tokenPath, { token, fingerprint: tokenFingerprint });
  await writeJson(apiKeyPath, { api_key: apiKey, fingerprint: sha256(apiKey) });

  await mkdir(workspace, { recursive: true, mode: 0o700 });
  const workspaceServer = join(workspace, 'server');
  await copyFile(serverSource, workspaceServer);
  await chmod(workspaceServer, 0o600);

  /*
   * Fixture-only rewrite of the portable input: the hosted schema accepts
   * `local-executable` and the CLI uploads the exact compiled ELF. Scenarios,
   * prompts, requirements and the 3x2 concurrency-1 matrix are unchanged.
   */
  const portable = await readJson<Record<string, unknown>>(join(here, 'hosted-setup.json'));
  const authored = {
    ...portable,
    source: { kind: 'local-executable', path: 'server' },
  } as Record<string, unknown>;
  delete authored.evaluation_id;
  const config = evaluationSetupConfigSchema.parse(authored);
  await writeJson(join(workspace, 'eval.json'), config);

  await bootstrap(adminUrl, orgId, clerkOrgId);

  const apiUrl = new URL(adminUrl);
  apiUrl.username = 'malm_api';
  const apiDb = openDatabase(apiUrl.href);
  const store = createObjectStore({
    endpoint: process.env.FOUND62_S3_ENDPOINT ?? 'http://127.0.0.1:59000',
    region: process.env.FOUND62_S3_REGION ?? 'us-east-1',
    accessKeyId: process.env.FOUND62_S3_ACCESS_KEY ?? 'found62',
    secretAccessKey: process.env.FOUND62_S3_SECRET_KEY ?? 'found62-local-secret',
  });
  const connections = await loadConnectionCipher(keyFile);
  let servers: Awaited<ReturnType<typeof buildServers>> | undefined;
  let refresher: NodeJS.Timeout | undefined;

  try {
    servers = await buildServers({
      ...(connections ? { connections } : {}),
      pool: apiDb,
      verify: async (secret: string) => {
        if (secret !== apiKey) {
          throw new ApiError(401, 'INVALID_KEY', 'Invalid organization API key.');
        }
        return { key_id: 'found62', clerk_org_id: clerkOrgId };
      },
      logger: false,
      storage: {
        store,
        bucket: process.env.FOUND62_S3_BUCKET ?? 'malm-found62',
      },
      publication: {
        bucket: process.env.FOUND62_PUBLICATION_BUCKET ?? 'malm-publications',
      },
    });
    await servers.publicApi.listen({ host: '127.0.0.1', port: apiPort });
    await servers.privateApi.listen({ host: '127.0.0.1', port: apiPort + 1 });
    refresher = setInterval(() => {
      void refresh(adminUrl, orgId).catch(() => {});
    }, 60_000);
    const env = {
      ...process.env,
      MALM_API_KEY: apiKey,
      MALM_API_ORIGIN: `http://127.0.0.1:${String(apiPort)}`,
      MALM_HOME: join(workspace, '.malm-home'),
    };

    await refresh(adminUrl, orgId);
    const connection = await cli(
      [
        'connections',
        'add',
        'found62-guard',
        '--field=token',
        '--destination=https://mcp.linear.app',
        '--secret-stdin',
      ],
      env,
      `${token}\n`,
    );
    const connectionId = connection.id;
    const connectionVersion = connection.version;
    if (typeof connectionId !== 'string' || typeof connectionVersion !== 'number') {
      throw new Error('FOUND62_CONNECTION: the CLI did not return a connection identity.');
    }
    const pinnedConnection = await checkConnection(
      adminUrl,
      orgId,
      connectionId,
      connectionVersion,
    );

    await refresh(adminUrl, orgId);
    const setup = await cli(['eval', 'setup', '--config', 'eval.json', '--input', 'server'], env);
    const evaluationId = setup.evaluation_id;
    if (typeof evaluationId !== 'string') {
      throw new Error('FOUND62_SETUP: the CLI did not return an evaluation ID.');
    }

    const receiptPath = join(workspace, 'submission-receipt.json');
    await refresh(adminUrl, orgId);
    const submitted = await cli(
      ['eval', 'execute', evaluationId, '--receipt', receiptPath],
      env,
    );
    const execution = submitted.execution as Record<string, unknown> | undefined;
    const executionId = execution?.execution_id;
    if (typeof executionId !== 'string') {
      throw new Error('FOUND62_SUBMIT: the CLI did not return an execution ID.');
    }
    const receipt = await readJson<{
      execution_id?: string;
      evaluation_id?: string;
      request_sha256?: string;
      request?: { request_id?: string };
    }>(receiptPath);
    const requestId = receipt.request?.request_id;
    if (
      receipt.execution_id !== executionId ||
      receipt.evaluation_id !== evaluationId ||
      typeof requestId !== 'string'
    ) {
      throw new Error('FOUND62_SUBMIT: the submission receipt does not match the response.');
    }

    const row = await admittedExecution(adminUrl, orgId, evaluationId);
    if (
      row.id !== executionId ||
      row.evaluation_id !== evaluationId ||
      row.work_request.request_id !== requestId
    ) {
      throw new Error('FOUND62_SUBMIT: the admitted execution differs from the receipt.');
    }
    const admitted = assertAdmittedMatrix(row);
    const admittedConfig = evalConfigSchema.parse(row.config_snapshot);
    const configSha256 = canonicalJson(toJsonValue(admittedConfig)).hash;

    const bound = admitted.map(({ trial, trial_ordinal }) => {
      const target = allocationFor(trial.trial_id);
      const allocated = ensureTrial(allocation, trial.trial_id, {
        issue_id: target.issue_id,
        title: target.expected_title,
      });
      return {
        trial_id: trial.trial_id,
        trial_ordinal,
        attempt_no: 1,
        issue_id: allocated.trial.issue_id,
        expected_title: allocated.trial.title,
        upstream_initial_title: target.upstream_initial_title,
      };
    });
    await saveState(fixtureRoot, allocation);
    const writable = bound.filter((trial) => allocationFor(trial.trial_id).writable);
    const readOnly = bound.filter((trial) => !allocationFor(trial.trial_id).writable);
    const titlesByIssue = new Map<string, string>();
    for (const trial of bound) {
      const seen = titlesByIssue.get(trial.issue_id);
      if (seen !== undefined && seen !== trial.expected_title) {
        throw new Error(
          `FOUND62_ALLOCATOR: ${trial.issue_id} is assigned more than one expected title.`,
        );
      }
      titlesByIssue.set(trial.issue_id, trial.expected_title);
    }
    if (
      new Set(writable.map((trial) => trial.issue_id)).size !== writable.length ||
      new Set(writable.map((trial) => trial.expected_title)).size !== writable.length ||
      writable.some((trial) => readOnly.some((other) => other.issue_id === trial.issue_id))
    ) {
      throw new Error(
        'FOUND62_ALLOCATOR: writable targets must be distinct and never shared with a read-only trial.',
      );
    }

    const bindings = {
      protocol: 'found62_attempt_bindings_v1',
      scope: 'fixture-only attempt credential bindings over a real CLI admission',
      org_id: orgId,
      evaluation_id: evaluationId,
      execution_id: executionId,
      trials: bound.map((trial) => ({
        trial_id: trial.trial_id,
        trial_ordinal: trial.trial_ordinal,
        issue_id: trial.issue_id,
        expected_title: trial.expected_title,
        attempts: [1],
      })),
    };

    const plan = {
      protocol: 'found62_daemon_plan_v1',
      subject_id: randomUUID(),
      controller_id: controllerId,
      org_id: orgId,
      clerk_org_id: clerkOrgId,
      evaluation_id: evaluationId,
      connection_id: connectionId,
      connection_version: connectionVersion,
      key_file: keyFile,
      state_directory: stateDirectory,
      connection_origin: 'https://mcp.linear.app',
      token_fingerprint: tokenFingerprint,
      runs: Object.fromEntries(
        bound.map((trial) => [
          trial.trial_id,
          {
            execution_id: executionId,
            evaluation_id: evaluationId,
            request_id: requestId,
            trial_id: trial.trial_id,
            issue_id: trial.issue_id,
            title: trial.expected_title,
            config_sha256: configSha256,
          },
        ]),
      ),
    };
    const assignment = {
      protocol: 'found62_cli_workload_assignment_v1',
      scope: 'fixture-only per-trial wiring over a real CLI admission',
      org_id: orgId,
      clerk_org_id: clerkOrgId,
      evaluation_id: evaluationId,
      execution_id: executionId,
      request_id: requestId,
      controller_id: controllerId,
      connection: {
        id: connectionId,
        version: connectionVersion,
        origin: 'https://mcp.linear.app',
        token_fingerprint: tokenFingerprint,
      },
      concurrency: 1,
      trials: bound,
      credential: {
        kind: 'per-attempt-synthetic-credential',
        translation: 'test-only fixture delivery; the pinned Connection bearer is never delivered',
        derivation: 'hmac-sha256',
        message: '<execution_id>\\n<trial_id>\\n<attempt_no>',
        prefix: 'found62-attempt-',
        guard_ledger: '/var/lib/malm-found62/guard/assignments.json',
      },
      upstream: { marker: SEARCH_MARKER, origin: 'fake found62-upstream only' },
      admission: {
        submitted_by: 'packaged CLI',
        selected_trials: admitted.length,
        attempts_created_by_api: 0,
        canonical_order: [...trialKeys],
      },
      fixture_only: [
        'synthetic organization API-key verifier',
        'issue/title allocation',
        'per-attempt credential derivation and controller-owned guard ledger',
        'guard assignment claim',
        'scripted model tool choice',
        'fake upstream',
      ],
    };
    await writeJson(planPath, plan);
    await writeJson(assignmentPath, assignment);
    await writeJson(bindingsPath, bindings);
    await writeJson(upstreamSeedPath, upstreamSeed(bound));

    console.log(
      JSON.stringify(
        {
          action: 'cli-admission-six',
          org_id: orgId,
          evaluation_id: evaluationId,
          execution_id: executionId,
          request_id: requestId,
          controller_id: controllerId,
          state_directory: stateDirectory,
          trial_count: admitted.length,
          trials: bound.map((trial) => ({
            trial_id: trial.trial_id,
            trial_ordinal: trial.trial_ordinal,
            issue_id: trial.issue_id,
            expected_title: trial.expected_title,
          })),
          connection_id: connectionId,
          connection_version: connectionVersion,
          token_fingerprint: tokenFingerprint,
          api_key_fingerprint: sha256(apiKey),
          admission: {
            executions: 1,
            attempts: 0,
            status: row.status,
            preparation: 'controller-owned',
            concurrency: row.resources.concurrency,
          },
          plan: planPath,
          assignment: assignmentPath,
          attempt_bindings: bindingsPath,
          upstream_seed: upstreamSeedPath,
          receipt: receiptPath,
          pinned_connection: pinnedConnection,
        },
        null,
        2,
      ),
    );
  } finally {
    if (refresher) {
      clearInterval(refresher);
    }
    if (servers) {
      await Promise.allSettled([servers.publicApi.close(), servers.privateApi.close()]);
      await servers.telemetry.shutdown().catch(() => {});
    }
    store.close();
    await apiDb.$client.end();
  }
};

await main();
