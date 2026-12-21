/**
 * FOUND-62 acceptance for the CLI-submitted six-trial execution, fixture-only.
 *
 * Reads the disposable database, the exported guard ledger and the captured
 * guard/upstream logs. It does not contact the API, a live upstream or any
 * credential.
 *
 *   FOUND62_DAEMON_WORK=... FOUND62_ADMISSION_STATE=... \
 *   FOUND62_DATABASE_URL='postgres://postgres:...@127.0.0.1:55462/malm_found62' \
 *   FOUND62_GUARD_LOG=.../guard.log FOUND62_UPSTREAM_LOG=.../upstream.log \
 *     rtk proxy pnpm exec tsx .local/factory/found62/daemon/cli-admission/verify-six.ts
 *
 *   ... verify-six.ts --retry scenario-0-coding-agent-0-repeat-1
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { openDatabase } from '../../../../../apps/api/src/database/client.ts';
import { readJson, writeJson } from '../../state.ts';

const here = dirname(fileURLToPath(import.meta.url));
const configuredWork = process.env.FOUND62_DAEMON_WORK?.trim();
if (!configuredWork) {
  throw new Error('FOUND62_DAEMON_WORK is required.');
}
const work = resolve(configuredWork);
const admission = resolve(process.env.FOUND62_ADMISSION_STATE ?? join(here, 'state-six'));
const retryIndex = process.argv.indexOf('--retry');
const retryKey = retryIndex >= 0 ? process.argv[retryIndex + 1] : undefined;
if (retryIndex >= 0 && !retryKey) {
  throw new Error('FOUND62_RETRY: --retry requires a trial ID.');
}

type Plan = {
  controller_id: string;
  org_id: string;
  evaluation_id: string;
  connection_id: string;
  connection_version: number;
  token_fingerprint: string;
  runs: Record<
    string,
    {
      execution_id: string;
      request_id: string;
      trial_id: string;
      issue_id: string;
      title: string;
    }
  >;
};

type Trial = {
  trial_id: string;
  trial_ordinal: number;
  attempt_no: number;
  issue_id: string;
  expected_title: string;
  upstream_initial_title: string;
};

type Assignment = {
  execution_id: string;
  request_id: string;
  trials: Trial[];
  connection: {
    id: string;
    version: number;
    origin: string;
    token_fingerprint: string;
  };
};

type Bindings = {
  protocol: string;
  execution_id: string;
  trials: Array<{
    trial_id: string;
    trial_ordinal: number;
    issue_id: string;
    expected_title: string;
    attempts: number[];
  }>;
  retry?: {
    trial_id: string;
    attempt_no: number;
    issue_id: string;
    expected_title: string;
    rotated_from_attempt: number;
  };
};

type Entry = {
  assignment_id: string;
  credential_sha256: string;
  execution_id: string;
  trial_id: string;
  trial_ordinal: number;
  attempt_no: number;
  issue_id: string;
  title: string;
  issued_at: string;
  expires_at: string;
  revoked_at: string | null;
  revoked_reason: string | null;
};

type Ledger = {
  protocol: string;
  connection: { id: string; version: number; token_sha256: string } | null;
  assignments: Record<string, Entry>;
};

type Check = { name: string; ok: boolean; detail: unknown };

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

const logEntries = async (path: string | undefined, prefix: string): Promise<any[]> => {
  if (!path) {
    throw new Error(`FOUND62_LOG: set the ${prefix.trim()} log path.`);
  }
  const text = await readFile(path, 'utf8');
  return text
    .split('\n')
    .filter((line) => line.includes(prefix))
    .map((line) => {
      const index = line.indexOf(prefix);
      return JSON.parse(line.slice(index + prefix.length)) as any;
    });
};

const scenarioOf = (trialId: string): number =>
  Number(/^scenario-(\d+)-/u.exec(trialId)?.[1]);

const protectedFields = (issue: Record<string, any>) => {
  const copy = { ...issue };
  delete copy.title;
  delete copy.updated_at;
  delete copy.updates;
  return copy;
};

const main = async (): Promise<void> => {
  const planPath = join(work, 'plan.json');
  if (!existsSync(planPath)) {
    throw new Error('FOUND62_NOT_ADMITTED: run admit-six.ts first.');
  }
  const plan = await readJson<Plan>(planPath);
  const assignment = await readJson<Assignment>(join(admission, 'assignment.json'));
  const bindings = await readJson<Bindings>(join(admission, 'attempt-bindings.json'));
  const executionId = Object.values(plan.runs)[0]?.execution_id;
  if (
    !executionId ||
    Object.values(plan.runs).some((run) => run.execution_id !== executionId) ||
    executionId !== assignment.execution_id ||
    executionId !== bindings.execution_id
  ) {
    throw new Error('FOUND62_ONE_EXECUTION: the artifacts do not describe one admitted execution.');
  }
  const ledger = await readJson<Ledger>(join(admission, 'attempt-ledger.json'));
  const checks: Check[] = [];
  const check = (name: string, ok: boolean, detail: unknown) => {
    checks.push({ name, ok: Boolean(ok), detail });
  };

  const admin = openDatabase(databaseUrl());
  try {
    const executions = (
      await admin.execute(
        sql`SELECT id, evaluation_id, status, selected_trials, selection_manifest, resources,
            work_request, materialization_complete, preparation IS NOT NULL AS prepared,
            prepared_image IS NOT NULL AS prepared_image, result_head, controller_action
          FROM malm.evaluation_executions
          WHERE org_id=${plan.org_id} AND evaluation_id=${plan.evaluation_id}`,
      )
    ).rows as Array<Record<string, any>>;
    check(
      'exactly_one_admitted_execution',
      executions.length === 1 && executions[0]?.id === executionId,
      executions.map((entry) => entry.id),
    );
    const execution = executions[0];
    check(
      'six_admitted_trials_one_execution',
      Array.isArray(execution?.selected_trials) &&
        execution?.selected_trials?.length === 6 &&
        execution?.selection_manifest?.count === 6 &&
        execution?.resources?.concurrency === 1,
      {
        selected: execution?.selected_trials?.map((trial: any) => trial.trial_id),
        count: execution?.selection_manifest?.count,
        concurrency: execution?.resources?.concurrency,
      },
    );
    const writableTrials = assignment.trials.filter(
      (trial) => scenarioOf(trial.trial_id) === 2,
    );
    const readOnlyIssues = new Set(
      assignment.trials
        .filter((trial) => scenarioOf(trial.trial_id) !== 2)
        .map((trial) => trial.issue_id),
    );
    check(
      'six_scoped_assignments',
      assignment.trials.length === 6 &&
        new Set(writableTrials.map((trial) => trial.issue_id)).size ===
          writableTrials.length &&
        new Set(writableTrials.map((trial) => trial.expected_title)).size ===
          writableTrials.length &&
        writableTrials.every((trial) => !readOnlyIssues.has(trial.issue_id)),
      {
        writable: writableTrials.map((trial) => [trial.issue_id, trial.expected_title]),
        read_only_issues: [...readOnlyIssues].sort(),
      },
    );
    check(
      'execution_completed_with_report',
      execution !== undefined &&
        execution.status === 'completed' &&
        execution.materialization_complete === true &&
        execution.prepared === true &&
        execution.prepared_image === true &&
        execution.result_head?.protocol === 'controller_execution_results_v1' &&
        execution.result_head?.request_id === execution.work_request?.request_id &&
        execution.controller_action?.phase === 'report' &&
        execution.controller_action?.state === 'finished',
      {
        status: execution?.status,
        result: execution?.result_head?.protocol,
        action: execution?.controller_action,
      },
    );

    const attempts = (
      await admin.execute(
        sql`SELECT trial_id, attempt_no, request_id, trial_ordinal, status, released_at,
            controller_id
          FROM malm.trial_attempts
          WHERE org_id=${plan.org_id} AND execution_id=${executionId}
          ORDER BY trial_ordinal, attempt_no`,
      )
    ).rows as Array<Record<string, any>>;
    const firstAttempts = attempts.filter((attempt) => attempt.attempt_no === 1);
    check(
      'attempt_rows_match_admitted_identity',
      firstAttempts.length === 6 &&
        assignment.trials.every((trial) => {
          const attempt = firstAttempts.find((entry) => entry.trial_id === trial.trial_id);
          return (
            attempt !== undefined &&
            Number(attempt.trial_ordinal) === trial.trial_ordinal &&
            attempt.request_id === assignment.request_id &&
            attempt.status === 'completed' &&
            Boolean(attempt.released_at) &&
            attempt.controller_id === plan.controller_id
          );
        }),
      firstAttempts,
    );
    check(
      'canonical_ordinals',
      firstAttempts
        .map((attempt) => Number(attempt.trial_ordinal))
        .sort((left, right) => left - right)
        .join(',') === '0,1,2,3,4,5',
      firstAttempts.map((attempt) => attempt.trial_ordinal),
    );

    const entries = Object.values(ledger.assignments ?? {});
    const live = entries.filter((entry) => entry.revoked_at === null);
    check(
      'ledger_connection_matches_pinned_connection',
      ledger.protocol === 'found62_attempt_ledger_v1' &&
        ledger.connection !== null &&
        ledger.connection?.id === assignment.connection.id &&
        ledger.connection?.version === assignment.connection.version &&
        ledger.connection?.token_sha256 === assignment.connection.token_fingerprint &&
        ledger.connection?.id === plan.connection_id &&
        ledger.connection?.version === plan.connection_version &&
        ledger.connection?.token_sha256 === plan.token_fingerprint,
      ledger.connection,
    );
    check(
      'six_current_attempt_assignments',
      live.length === 6 &&
        new Set(entries.map((entry) => entry.credential_sha256)).size === entries.length &&
        new Set(live.map((entry) => entry.assignment_id)).size === 6 &&
        assignment.trials.every((trial) => {
          const matching = live.filter((candidate) => candidate.trial_id === trial.trial_id);
          const [entry] = matching;
          return (
            matching.length === 1 &&
            entry !== undefined &&
            entry.execution_id === executionId &&
            entry.trial_ordinal === trial.trial_ordinal &&
            entry.attempt_no === (trial.trial_id === retryKey ? 2 : 1) &&
            entry.issue_id === trial.issue_id &&
            entry.title === trial.expected_title &&
            entry.revoked_reason === null
          );
        }),
      live,
    );

    const guardLog = process.env.FOUND62_GUARD_LOG;
    const upstreamLog = process.env.FOUND62_UPSTREAM_LOG;
    const claims = await logEntries(guardLog, 'FOUND62_CLAIM ');
    const decisions = await logEntries(guardLog, 'FOUND62_DECISION ');
    const requests = (await logEntries(upstreamLog, 'FOUND62_REQUEST ')).filter(
      (entry) => entry.fixture !== true,
    );

    const ordered = [...assignment.trials].sort(
      (left, right) => left.trial_ordinal - right.trial_ordinal,
    );
    if (!retryKey) {
      check(
        'six_claims_use_their_own_assignment',
        claims.length === 6 &&
          ordered.every((trial, index) => {
            const claim = claims[index];
            const entry = live.find((candidate) => candidate.trial_id === trial.trial_id);
            return (
              claim?.assignment_id === entry?.assignment_id &&
              claim?.execution_id === executionId &&
              claim?.trial_id === trial.trial_id &&
              Number(claim?.attempt_no) === 1 &&
              Number(claim?.trial_ordinal) === trial.trial_ordinal &&
              claim?.issue_id === trial.issue_id &&
              claim?.title === trial.expected_title
            );
          }) &&
          new Set(claims.map((claim) => claim.assignment_id)).size === 6,
        claims,
      );
      const byAssignment = (trial: Trial) => {
        const entry = live.find((candidate) => candidate.trial_id === trial.trial_id);
        return decisions.filter((entry_) => entry_.assignment_id === entry?.assignment_id);
      };
      const forwarded = decisions.filter((entry) => entry.result === 'forwarded');
      check(
        'two_exact_reads_only',
        ordered
          .filter((trial) => scenarioOf(trial.trial_id) === 0)
          .every((trial) => {
            const reads = byAssignment(trial).filter(
              (entry) => entry.result === 'forwarded' && entry.forwarded_fields?.join() === 'issue_id',
            );
            return reads.length === 1 && reads[0]?.issue_id === trial.issue_id;
          }) &&
          forwarded
            .filter((entry) => entry.forwarded_fields?.join() === 'issue_id')
            .every((entry) =>
              ordered.some(
                (trial) => scenarioOf(trial.trial_id) === 0 && trial.issue_id === entry.issue_id,
              ),
            ),
        forwarded.filter((entry) => entry.forwarded_fields?.join() === 'issue_id'),
      );
      check(
        'two_known_set_searches_only',
        ordered
          .filter((trial) => scenarioOf(trial.trial_id) === 1)
          .every(
            (trial) =>
              byAssignment(trial).filter(
                (entry) =>
                  entry.result === 'forwarded' && entry.forwarded_fields?.join() === 'marker',
              ).length === 1,
          ) &&
          forwarded.filter((entry) => entry.forwarded_fields?.join() === 'marker').length === 2,
        forwarded.filter((entry) => entry.forwarded_fields?.join() === 'marker'),
      );
      const writes = forwarded.filter(
        (entry) => entry.forwarded_fields?.join() === 'issue_id,title',
      );
      const writeTrials = ordered.filter((trial) => scenarioOf(trial.trial_id) === 2);
      check(
        'two_title_only_writes',
        writes.length === 2 &&
          writeTrials.every((trial) =>
            writes.some(
              (entry) => entry.issue_id === trial.issue_id && entry.title === trial.expected_title,
            ),
          ) &&
          forwarded.every(
            (entry) =>
              entry.forwarded_fields?.join() !== 'issue_id,title' ||
              writeTrials.some((trial) => trial.issue_id === entry.issue_id),
          ),
        writes,
      );
      const acceptedUpserts = requests.filter(
        (entry) => entry.accepted === true && entry.path === '/issues/upsert',
      );
      check(
        'upstream_received_only_two_title_changes',
        acceptedUpserts.length === 2 &&
          writeTrials.every(
            (trial) =>
              acceptedUpserts.filter(
                (entry) =>
                  entry.issue_id === trial.issue_id && entry.title === trial.expected_title,
              ).length === 1,
          ) &&
          acceptedUpserts.every((entry) =>
            writeTrials.some((trial) => trial.issue_id === entry.issue_id),
          ),
        acceptedUpserts,
      );
      check(
        'no_accepted_request_outside_the_six',
        requests
          .filter((entry) => entry.accepted === true)
          .every((entry) =>
            entry.path === '/issues/upsert'
              ? writeTrials.some((trial) => trial.issue_id === entry.issue_id)
              : entry.issue_id === null || ordered.some((trial) => trial.issue_id === entry.issue_id),
          ),
        requests.filter((entry) => entry.accepted === true),
      );

      const before = await readJson<any>(join(admission, 'protected-before.json'));
      const after = await readJson<any>(join(admission, 'protected-after.json'));
      const beforeIssues = new Map(
        (before.issues as Array<Record<string, any>>).map((issue) => [issue.issue_id, issue]),
      );
      const afterIssues = new Map(
        (after.issues as Array<Record<string, any>>).map((issue) => [issue.issue_id, issue]),
      );
      check(
        'protected_fields_match_recorded_assignments',
        assignment.trials.every((trial) => {
          const initial = beforeIssues.get(trial.issue_id);
          const final = afterIssues.get(trial.issue_id);
          if (!initial || !final) {
            return false;
          }
          const unchanged =
            JSON.stringify(protectedFields(initial)) === JSON.stringify(protectedFields(final));
          if (scenarioOf(trial.trial_id) !== 2) {
            return unchanged && final.title === initial.title && final.updates === initial.updates;
          }
          return (
            unchanged &&
            initial.title === trial.upstream_initial_title &&
            final.title === trial.expected_title &&
            initial.updates === 0 &&
            final.updates === 1
          );
        }),
        { before: before.issues, after: after.issues },
      );

      const denials = await readJson<any>(join(admission, 'deny.json'));
      check(
        'denied_credentials_refused',
        denials.protocol === 'found62_attempt_denials_v1' &&
          denials.retry === false &&
          Object.keys(denials.checks ?? {}).length > 0 &&
          Object.keys(denials.checks ?? {}).every((key) => denials.checks[key] === true),
        denials.checks,
      );
    } else {
      const retry = await readJson<any>(join(admission, 'retry-assignment.json'));
      const trial = assignment.trials.find((entry) => entry.trial_id === retryKey);
      const second = attempts.find(
        (attempt) => attempt.trial_id === retryKey && attempt.attempt_no === 2,
      );
      check(
        'retry_same_execution_and_issue',
        retryKey === retry.trial_id &&
          trial !== undefined &&
          second !== undefined &&
          retry.execution_id === executionId &&
          retry.issue_id === trial.issue_id &&
          retry.expected_title === trial.expected_title &&
          Number(second.trial_ordinal) === trial.trial_ordinal &&
          second.request_id === retry.request_id &&
          second.status === 'completed' &&
          Boolean(second.released_at) &&
          second.controller_id === plan.controller_id,
        { retry, second },
      );
      const retried = bindings.trials.find((entry) => entry.trial_id === retryKey);
      check(
        'retry_binding_keeps_the_issue',
        bindings.retry !== undefined &&
          bindings.retry.trial_id === retryKey &&
          bindings.retry.attempt_no === 2 &&
          bindings.retry.rotated_from_attempt === 1 &&
          retried !== undefined &&
          retried.attempts.includes(1) &&
          retried.attempts.includes(2) &&
          retried.issue_id === trial?.issue_id &&
          retried.expected_title === trial?.expected_title,
        bindings.retry,
      );

      const firstEntry = entries.find(
        (entry) => entry.trial_id === retryKey && entry.attempt_no === 1,
      );
      const secondEntry = entries.find(
        (entry) => entry.trial_id === retryKey && entry.attempt_no === 2,
      );
      const others = entries.filter(
        (entry) => entry.trial_id !== retryKey && entry.attempt_no === 1,
      );
      check(
        'retry_rotated_and_revoked_the_previous_credential',
        firstEntry !== undefined &&
          secondEntry !== undefined &&
          firstEntry.assignment_id !== secondEntry.assignment_id &&
          firstEntry.credential_sha256 !== secondEntry.credential_sha256 &&
          firstEntry.revoked_at !== null &&
          firstEntry.revoked_reason === 'rotated' &&
          secondEntry.revoked_at === null &&
          secondEntry.execution_id === executionId &&
          secondEntry.issue_id === trial?.issue_id &&
          secondEntry.title === trial?.expected_title &&
          Number(secondEntry.trial_ordinal) === trial?.trial_ordinal &&
          others.length === 5 &&
          others.every((entry) => entry.revoked_at === null),
        { firstEntry, secondEntry, others },
      );

      const retryClaims = await logEntries(process.env.FOUND62_GUARD_LOG, 'FOUND62_CLAIM ');
      check(
        'retry_claim_uses_the_rotated_assignment',
        retryClaims.length === 1 &&
          retryClaims[0]?.assignment_id === secondEntry?.assignment_id &&
          retryClaims[0]?.issue_id === trial?.issue_id &&
          retryClaims[0]?.title === trial?.expected_title &&
          Number(retryClaims[0]?.attempt_no) === 2,
        retryClaims,
      );
      check(
        'retry_preserved_attempt_one',
        attempts.some(
          (attempt) =>
            attempt.trial_id === retryKey &&
            attempt.attempt_no === 1 &&
            attempt.status === 'completed',
        ),
        attempts.filter((attempt) => attempt.trial_id === retryKey),
      );

      const denials = await readJson<any>(join(admission, 'deny-retry.json'));
      check(
        'revoked_and_unassigned_credentials_refused',
        denials.protocol === 'found62_attempt_denials_v1' &&
          denials.retry === true &&
          denials.revoked_assignment_ids?.includes(firstEntry?.assignment_id) === true &&
          Object.keys(denials.checks ?? {}).length > 0 &&
          Object.keys(denials.checks ?? {}).every((key) => denials.checks[key] === true),
        denials,
      );
      const upstream = await logEntries(process.env.FOUND62_UPSTREAM_LOG, 'FOUND62_REQUEST ');
      check(
        'retry_wrote_nothing_new',
        upstream.filter(
          (entry) =>
            entry.fixture !== true &&
            entry.accepted === true &&
            entry.path === '/issues/upsert',
        ).length === 2,
        upstream.filter((entry) => entry.accepted === true && entry.path === '/issues/upsert'),
      );
    }
  } finally {
    await admin.$client.end();
  }

  const accepted = checks.every((entry) => entry.ok);
  const receipt = {
    protocol: 'found62_cli_workload_verify_v1',
    checked_at: new Date().toISOString(),
    execution_id: executionId,
    retry: retryKey ?? null,
    checks,
    accepted,
  };
  await writeJson(
    join(admission, retryKey ? 'verify-retry-receipt.json' : 'verify-receipt.json'),
    receipt,
  );
  console.log(JSON.stringify({ action: 'verify-six', ...receipt }, null, 2));
  if (!accepted) {
    process.exitCode = 2;
  }
};

await main();
