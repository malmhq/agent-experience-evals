/**
 * FOUND-62 retry for the CLI-submitted six-trial execution, fixture-only.
 *
 * Admits attempt 2 for one existing trial of the single admitted execution
 * through the real `malm.accept_controller_rerun` SQL function and extends the
 * fixture-only attempt binding that keeps the original issue ID and title.
 *
 * This is not a second execution. The trial keeps its execution ID, trial ID,
 * trial ordinal and synthetic assignment; only the attempt number changes.
 *
 * Run while the controller is stopped, after the parent report finished:
 *
 *   FOUND62_DAEMON_WORK=... FOUND62_ADMISSION_STATE=... \
 *   FOUND62_DATABASE_URL='postgres://postgres:...@127.0.0.1:55462/malm_found62' \
 *     rtk proxy pnpm exec tsx .local/factory/found62/daemon/cli-admission/retry-six.ts \
 *       scenario-0-coding-agent-0-repeat-1
 */
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { openDatabase } from '../../../../../packages/database/src/client.ts';
import { inOrganization } from '../../../../../apps/api/src/database/client.ts';
import { readJson, sha256, writeJson } from '../../state.ts';

const here = dirname(fileURLToPath(import.meta.url));
const configuredWork = process.env.FOUND62_DAEMON_WORK?.trim();
if (!configuredWork) {
  throw new Error('FOUND62_DAEMON_WORK is required.');
}
const work = resolve(configuredWork);
const admission = resolve(process.env.FOUND62_ADMISSION_STATE ?? join(here, 'state-six'));
const planPath = join(work, 'plan.json');
const assignmentPath = join(admission, 'assignment.json');
const retryPath = join(admission, 'retry-assignment.json');
const key = process.argv[2] ?? 'scenario-0-coding-agent-0-repeat-1';

type Plan = {
  controller_id: string;
  org_id: string;
  clerk_org_id: string;
  evaluation_id: string;
  token_fingerprint: string;
  runs: Record<
    string,
    {
      execution_id: string;
      evaluation_id: string;
      request_id: string;
      trial_id: string;
      issue_id: string;
      title: string;
      config_sha256: string;
    }
  >;
};

type Assignment = {
  execution_id: string;
  request_id: string;
  trials: Array<{
    trial_id: string;
    trial_ordinal: number;
    attempt_no: number;
    issue_id: string;
    expected_title: string;
    upstream_initial_title: string;
  }>;
};

type Bindings = {
  protocol: string;
  execution_id: string;
  evaluation_id: string;
  trials: Array<{
    trial_id: string;
    trial_ordinal: number;
    issue_id: string;
    expected_title: string;
    attempts: number[];
  }>;
  retry?: unknown;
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

const main = async (): Promise<void> => {
  if (!existsSync(planPath) || !existsSync(assignmentPath)) {
    throw new Error('FOUND62_NOT_ADMITTED: run admit-six.ts first.');
  }
  const plan = await readJson<Plan>(planPath);
  const assignment = await readJson<Assignment>(assignmentPath);
  const run = plan.runs[key];
  const bound = assignment.trials.find((trial) => trial.trial_id === key);
  if (!run || !bound) {
    throw new Error(`FOUND62_TRIAL: ${key} is not part of the admitted execution.`);
  }
  if (
    run.execution_id !== assignment.execution_id ||
    run.request_id !== assignment.request_id ||
    bound.issue_id !== run.issue_id ||
    bound.expected_title !== run.title
  ) {
    throw new Error('FOUND62_RETRY_MAPPING: the plan and assignment disagree.');
  }

  const url = databaseUrl();
  const admin = openDatabase(url);
  const apiUrl = new URL(url);
  apiUrl.username = 'malm_api';
  const api = openDatabase(apiUrl.href);
  try {
    await admin.execute(
      sql`UPDATE malm.organizations SET clerk_checked_at=clock_timestamp() WHERE id=${plan.org_id}`,
    );
    const retry = (
      await admin.execute(
        sql`SELECT attempt_no, request_id, trial_id, trial_ordinal, status
          FROM malm.trial_attempts
          WHERE org_id=${plan.org_id} AND execution_id=${run.execution_id}
            AND trial_id=${key} AND attempt_no=2`,
      )
    ).rows[0];
    if (retry) {
      throw new Error(
        'FOUND62_RETRY_ALREADY_ADMITTED: reset the disposable database and admission state to rehearse again.',
      );
    }
    const row = (
      await admin.execute(
        sql`SELECT status, org_id, work_request, selection_manifest,
            result_head->>'protocol' AS result_protocol,
            result_head->>'manifest_sha256' AS baseline_sha256,
            controller_action->>'phase' AS action_phase,
            controller_action->>'state' AS action_state,
            prepared_image IS NOT NULL AS prepared,
            preparation IS NOT NULL AS has_preparation,
            materialization_complete
          FROM malm.evaluation_executions
          WHERE org_id=${plan.org_id} AND evaluation_id=${plan.evaluation_id}
            AND id=${run.execution_id}`,
      )
    ).rows[0] as Record<string, unknown> | undefined;
    if (!row) {
      throw new Error('FOUND62_RETRY_ORDER: the admitted execution is missing.');
    }
    if (
      row.status !== 'completed' ||
      (row.work_request as { action?: string } | undefined)?.action !== 'execute' ||
      row.result_protocol !== 'controller_execution_results_v1' ||
      row.action_phase !== 'report' ||
      row.action_state !== 'finished' ||
      row.prepared !== true ||
      row.has_preparation !== true ||
      row.materialization_complete !== true
    ) {
      throw new Error(
        'FOUND62_RETRY_BASELINE: the execution has not finished its real report with a prepared image and complete materialization.',
      );
    }
    const baseline = row.baseline_sha256;
    if (typeof baseline !== 'string' || !/^[a-f0-9]{64}$/u.test(baseline)) {
      throw new Error('FOUND62_RETRY_BASELINE: the report manifest hash is unavailable.');
    }
    const first = (
      await admin.execute(
        sql`SELECT attempt_no, request_id, status, trial_ordinal, released_at
          FROM malm.trial_attempts
          WHERE org_id=${plan.org_id} AND execution_id=${run.execution_id}
            AND trial_id=${key} AND attempt_no=1`,
      )
    ).rows[0] as
      | { attempt_no?: number; status?: string; trial_ordinal?: number; released_at?: string }
      | undefined;
    if (
      !first ||
      first.status !== 'completed' ||
      !first.released_at ||
      Number(first.trial_ordinal) !== bound.trial_ordinal
    ) {
      throw new Error('FOUND62_RETRY_ORDER: attempt 1 is not a completed, released trial.');
    }

    const admissionRequest = randomUUID();
    const admissionHash = sha256(`${run.execution_id}:${admissionRequest}`);
    const admitted = await inOrganization(
      api,
      { key_id: 'found62', clerk_org_id: plan.clerk_org_id },
      (client) =>
        client.execute(
          sql`SELECT malm.accept_controller_rerun(${plan.org_id},${plan.evaluation_id},
            ${run.execution_id},${admissionRequest},${admissionHash},1,${baseline},
            ${JSON.stringify([{ trial_id: key, attempt_no: 1 }])}::jsonb,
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
      await admin.execute(
        sql`SELECT work_request->>'action' AS action, work_request->>'request_id' AS request_id,
            (work_request->>'action_revision')::int AS action_revision
          FROM malm.evaluation_executions WHERE org_id=${plan.org_id} AND id=${run.execution_id}`,
      )
    ).rows[0] as
      | { action?: string; request_id?: string; action_revision?: number }
      | undefined;
    if (
      !accepted ||
      accepted.action !== 'rerun' ||
      accepted.request_id !== admissionRequest ||
      accepted.action_revision !== 2
    ) {
      throw new Error('FOUND62_RETRY_ADMISSION: the admitted work request does not match.');
    }
    const second = (
      await admin.execute(
        sql`SELECT attempt_no, request_id, trial_id, trial_ordinal, status
          FROM malm.trial_attempts
          WHERE org_id=${plan.org_id} AND execution_id=${run.execution_id}
            AND trial_id=${key} AND attempt_no=2`,
      )
    ).rows[0] as
      | { attempt_no?: number; request_id?: string; trial_ordinal?: number; status?: string }
      | undefined;
    if (
      !second ||
      second.request_id !== admissionRequest ||
      Number(second.trial_ordinal) !== bound.trial_ordinal ||
      second.status !== 'queued'
    ) {
      throw new Error('FOUND62_RETRY_CLAIM: attempt 2 was not admitted in the same trial identity.');
    }

    /*
     * The controller rotates the credential when it publishes attempt 2 and
     * revokes the attempt-1 assignment in the same guarded ledger write. This
     * fixture step only admits attempt 2 for this exact trial identity: the
     * issue and title never change, and a shared credential is never minted.
     */
    const bindingsPath = join(admission, 'attempt-bindings.json');
    const bindings = await readJson<Bindings>(bindingsPath);
    const trialBinding = bindings.trials.find((trial) => trial.trial_id === key);
    if (!trialBinding || bindings.execution_id !== run.execution_id) {
      throw new Error('FOUND62_RETRY_BINDING: the bindings do not name the retried trial.');
    }
    if (
      trialBinding.issue_id !== bound.issue_id ||
      trialBinding.expected_title !== bound.expected_title
    ) {
      throw new Error('FOUND62_RETRY_BINDING: the retry binding changed its issue or title.');
    }
    if (trialBinding.attempts.includes(2)) {
      throw new Error('FOUND62_RETRY_BINDING: attempt 2 is already admitted.');
    }
    trialBinding.attempts = [...trialBinding.attempts, 2];
    bindings.retry = {
      trial_id: key,
      attempt_no: 2,
      issue_id: bound.issue_id,
      expected_title: bound.expected_title,
      rotated_from_attempt: 1,
    };
    const retained = {
      protocol: 'found62_cli_workload_retry_v1',
      scope: 'fixture-only attempt rotation over a real rerun admission',
      execution_id: run.execution_id,
      evaluation_id: plan.evaluation_id,
      request_id: admissionRequest,
      action_revision: 2,
      baseline_sha256: baseline,
      trial_id: key,
      trial_ordinal: bound.trial_ordinal,
      attempt_no: 2,
      issue_id: bound.issue_id,
      expected_title: bound.expected_title,
      connection: {
        id: plan.connection_id,
        version: plan.connection_version,
        token_fingerprint: plan.token_fingerprint,
      },
      original: {
        attempt_no: 1,
        issue_id: run.issue_id,
        expected_title: run.title,
      },
      retained: bound.issue_id === run.issue_id && bound.expected_title === run.title,
      rotation: {
        revoked_attempt_no: 1,
        revoked_by: 'controller attempt-2 credential publication',
        new_credential: 'distinct derived attempt credential, never the Connection bearer',
      },
      attempt_bindings: bindingsPath,
      admission: { function: 'malm.accept_controller_rerun', outcome: 'accepted' },
    };
    await writeJson(bindingsPath, bindings);
    await writeJson(retryPath, retained);
    console.log(
      JSON.stringify(
        {
          action: 'retry-admitted-six',
          execution_id: run.execution_id,
          trial_id: key,
          attempt_no: 2,
          trial_ordinal: bound.trial_ordinal,
          issue_id: bound.issue_id,
          expected_title: bound.expected_title,
          retained: retained.retained,
          rotated_from_attempt: 1,
          baseline_sha256: baseline,
          attempt_bindings: bindingsPath,
          retry_assignment: retryPath,
        },
        null,
        2,
      ),
    );
  } finally {
    await Promise.allSettled([admin.$client.end(), api.$client.end()]);
  }
};

await main();
