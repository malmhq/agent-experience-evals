/**
 * FOUND-62 rehearsal attempt binding, fixture-only controller overlay.
 *
 * The isolated rehearsal delivers one synthetic credential per controller-owned
 * execution/trial/attempt instead of the pinned Connection bearer. The
 * controller reads its owned scope, finds the fixture binding for that exact
 * trial, derives a credential from the verified pinned Connection secret, and
 * publishes it to a guard ledger outside every trial pod. The trial receives
 * only the derived credential; the Connection bearer is never delivered.
 *
 * This is a test-only translation of the pinned Connection at the fixture
 * boundary. The real Connection row, version and pin check are unchanged, and
 * the ledger stores only the SHA-256 of the delivered credential.
 */
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { z } from 'zod';
import type { ControllerScope } from '@malm/evals';
import type { ExecutionControllerConfig } from './config.schema.ts';
import {
  rehearsalAttemptBindingsSchema,
  rehearsalAttemptLedgerSchema,
} from './credentials.schema.ts';

export const rehearsalAttemptPrefix = 'found62-attempt-';

/** Attempt credentials are valid only long enough for one serial trial. */
const rehearsalAttemptLifetimeMs = 120 * 60_000;

export type RehearsalAttemptPaths = { bindings: string; ledger: string };

export type RehearsalAttemptBinding = z.infer<
  typeof rehearsalAttemptBindingsSchema
>['trials'][number];

type Ledger = z.infer<typeof rehearsalAttemptLedgerSchema>;

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

const emptyLedger = (): Ledger => ({
  protocol: 'found62_attempt_ledger_v1',
  connection: null,
  assignments: {},
});

/**
 * Both fixture paths or neither, and only inside the isolated rehearsal with an
 * approved pinned Connection. Anything else fails closed before a trial starts.
 */
export const rehearsalAttemptPaths = (
  config: Pick<
    ExecutionControllerConfig,
    | 'CONTROLLER_REHEARSAL'
    | 'CONTROLLER_REHEARSAL_CONNECTION_ID'
    | 'CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS'
    | 'CONTROLLER_REHEARSAL_GUARD_LEDGER'
  >,
): RehearsalAttemptPaths | undefined => {
  const bindings = config.CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS;
  const ledger = config.CONTROLLER_REHEARSAL_GUARD_LEDGER;
  if (!bindings && !ledger) {
    return undefined;
  }
  if (config.CONTROLLER_REHEARSAL !== '1' || !config.CONTROLLER_REHEARSAL_CONNECTION_ID) {
    throw new Error('Attempt bindings require the pinned isolated rehearsal Connection.');
  }
  if (!bindings || !ledger) {
    throw new Error('Attempt bindings require both their binding file and the guard ledger.');
  }
  return { bindings, ledger };
};

/** Read the fixture bindings and admit only the exact owned trial and attempt. */
export const readRehearsalBinding = async (
  paths: RehearsalAttemptPaths,
  scope: ControllerScope,
): Promise<{ document: z.infer<typeof rehearsalAttemptBindingsSchema>; binding: RehearsalAttemptBinding }> => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(paths.bindings, 'utf8'));
  } catch (error) {
    throw new Error('The rehearsal attempt bindings are unreadable.', { cause: error });
  }
  const document = rehearsalAttemptBindingsSchema.parse(parsed);
  if (document.org_id !== scope.org_id || document.execution_id !== scope.execution_id) {
    throw new Error('The rehearsal attempt bindings belong to another execution.');
  }
  const matches = document.trials.filter((trial) => trial.trial_id === scope.trial_id);
  if (matches.length !== 1) {
    throw new Error('The rehearsal attempt bindings must name the owned trial exactly once.');
  }
  const binding = matches[0]!;
  if (!binding.attempts.includes(scope.attempt_no)) {
    throw new Error('The rehearsal attempt bindings do not admit the owned attempt.');
  }
  return { document, binding };
};

/**
 * Derive the attempt credential from the verified pinned Connection secret. The
 * host fixture derives the same value only to prove revoked credentials are
 * denied; neither side stores the credential itself.
 */
export const rehearsalAttemptCredential = (token: string, scope: ControllerScope): string =>
  rehearsalAttemptPrefix +
  createHmac('sha256', token)
    .update(`${scope.execution_id}\n${scope.trial_id}\n${String(scope.attempt_no)}`)
    .digest('hex');

/** Deterministic id: a restarted attempt rewrites its own ledger entry. */
export const rehearsalAssignmentId = (scope: ControllerScope): string =>
  'assign-' +
  sha256(`${scope.execution_id}\n${scope.trial_id}\n${String(scope.attempt_no)}`).slice(0, 48);

const readLedger = async (path: string): Promise<Ledger> => {
  try {
    return rehearsalAttemptLedgerSchema.parse(JSON.parse(await readFile(path, 'utf8')));
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 'ENOENT'
    ) {
      return emptyLedger();
    }
    throw new Error('The rehearsal guard ledger is unreadable.', { cause: error });
  }
};

const writeLedger = async (path: string, ledger: Ledger): Promise<void> => {
  await mkdir(dirname(path), { recursive: true, mode: 0o755 });
  const pending = join(dirname(path), `.${randomUUID()}.pending`);
  const handle = await open(pending, 'wx', 0o644);
  try {
    await handle.writeFile(`${JSON.stringify(ledger, null, 2)}\n`);
    await handle.sync();
  } finally {
    await handle.close();
  }
  await rename(pending, path);
};

/**
 * Publish exactly one current assignment for this attempt. A later attempt
 * rotates the credential and revokes its predecessor while keeping the issue.
 * Missing, conflicting or foreign bindings fail closed and start no trial.
 */
export const publishRehearsalAssignment = async (input: {
  paths: RehearsalAttemptPaths;
  scope: ControllerScope;
  binding: RehearsalAttemptBinding;
  credential: string;
  token: string;
  connection: { id: string; version: number };
}): Promise<{ assignment_id: string; token_sha256: string }> => {
  const { paths, scope, binding, credential, token, connection } = input;
  const ledger = await readLedger(paths.ledger);
  const fingerprint = sha256(credential);
  const tokenSha256 = sha256(token);
  if (ledger.connection) {
    if (
      ledger.connection.id !== connection.id ||
      ledger.connection.version !== connection.version ||
      ledger.connection.token_sha256 !== tokenSha256
    ) {
      throw new Error('The rehearsal guard ledger belongs to another pinned Connection.');
    }
  }
  const assignmentId = rehearsalAssignmentId(scope);
  const issuedAt = new Date();
  for (const entry of Object.values(ledger.assignments)) {
    if (entry.credential_sha256 === fingerprint && entry.assignment_id !== assignmentId) {
      throw new Error('A rehearsal attempt credential is already bound elsewhere.');
    }
    if (
      entry.execution_id === scope.execution_id &&
      entry.trial_id === scope.trial_id &&
      entry.assignment_id !== assignmentId &&
      entry.revoked_at === null
    ) {
      if (entry.attempt_no >= scope.attempt_no) {
        throw new Error('A later rehearsal attempt already owns this trial.');
      }
      entry.revoked_at = issuedAt.toISOString();
      entry.revoked_reason = 'rotated';
    }
  }
  ledger.connection ??= { id: connection.id, version: connection.version, token_sha256: tokenSha256 };
  ledger.assignments[assignmentId] = {
    assignment_id: assignmentId,
    credential_sha256: fingerprint,
    execution_id: scope.execution_id,
    trial_id: scope.trial_id,
    trial_ordinal: binding.trial_ordinal,
    attempt_no: scope.attempt_no,
    issue_id: binding.issue_id,
    title: binding.expected_title,
    issued_at: issuedAt.toISOString(),
    expires_at: new Date(issuedAt.getTime() + rehearsalAttemptLifetimeMs).toISOString(),
    revoked_at: null,
    revoked_reason: null,
  };
  await writeLedger(paths.ledger, ledger);
  return { assignment_id: assignmentId, token_sha256: tokenSha256 };
};

/**
 * A controller restart reuses the durable credential fact, so the ledger entry
 * must already exist. A missing or replaced entry fails closed instead of
 * silently delivering a credential the guard will not recognize.
 */
export const requireRehearsalAssignment = async (
  paths: RehearsalAttemptPaths,
  scope: ControllerScope,
  credential: string,
): Promise<void> => {
  const ledger = await readLedger(paths.ledger);
  const fingerprint = sha256(credential);
  const assignmentId = rehearsalAssignmentId(scope);
  const matches = Object.values(ledger.assignments).filter(
    (entry) => entry.credential_sha256 === fingerprint,
  );
  const entry = ledger.assignments[assignmentId];
  if (
    matches.length !== 1 ||
    !entry ||
    entry.credential_sha256 !== fingerprint ||
    entry.execution_id !== scope.execution_id ||
    entry.trial_id !== scope.trial_id ||
    entry.attempt_no !== scope.attempt_no ||
    entry.revoked_at !== null
  ) {
    throw new Error('The rehearsal guard ledger lost this attempt assignment.');
  }
};
