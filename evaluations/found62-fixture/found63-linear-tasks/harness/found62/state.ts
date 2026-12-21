/**
 * FOUND-62 durable fixture state.
 *
 * The state root is fixture-local and gitignored. It records the one stable
 * synthetic issue per logical trial, every guard grant, guard decisions, and
 * serial run receipts. Secrets are never stored here: grants keep only a
 * SHA-256 fingerprint of the credential the real controller resolved.
 */
import { createHash, randomUUID } from 'node:crypto';
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { AttemptOwnership, RerunAdmission } from './controller.ts';

export type LogicalTrial = {
  key: string;
  issue_id: string;
  title: string;
  sequence: number;
  created_at: string;
  updated_at: string;
};

export type Grant = {
  grant_id: string;
  trial_key: string;
  issue_id: string;
  title: string;
  secret_sha256: string;
  issued_at: string;
  expires_at: string;
  revoked_at: string | null;
  revoked_reason: string | null;
};

export type GuardDecision = {
  at: string;
  grant_id: string | null;
  issue_id: string | null;
  title: string | null;
  result: 'forwarded' | 'rejected';
  reason: string | null;
  forwarded_fields: string[];
};

export type RunCheck = {
  name: string;
  ok: boolean;
  detail: string;
};

export type RunRecord = {
  run_id: string;
  trial_key: string;
  issue_id: string;
  grant_id: string;
  controller_seam: 'real' | 'synthetic';
  token_fingerprint: string;
  reused_issue: boolean;
  revoked_stale_grants: number;
  process_id?: number;
  /**
   * Present only for a retry run: the real rerun admission and the
   * database-backed ownership observed before and after the restarted
   * controller process claimed the second attempt in the same execution.
   */
  fresh_owner?: {
    admission: RerunAdmission;
    previous: AttemptOwnership;
    claimed: AttemptOwnership;
    preserved: boolean;
    takeover_refused: boolean;
    separate_process: boolean;
  };
  checks: RunCheck[];
  accepted: boolean;
  started_at: string;
  finished_at: string;
};

export type RehearsalState = {
  protocol: 'found62_state_v1';
  next_sequence: number;
  trials: Record<string, LogicalTrial>;
  grants: Record<string, Grant>;
  guard_decisions: GuardDecision[];
  runs: RunRecord[];
};

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

export const statePath = (root: string): string => join(root, 'rehearsal.json');

export const emptyState = (): RehearsalState => ({
  protocol: 'found62_state_v1',
  next_sequence: 1,
  trials: {},
  grants: {},
  guard_decisions: [],
  runs: [],
});

const isMissing = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';

export const loadState = async (root: string): Promise<RehearsalState> => {
  try {
    const parsed: unknown = JSON.parse(await readFile(statePath(root), 'utf8'));
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('protocol' in parsed) ||
      parsed.protocol !== 'found62_state_v1'
    ) {
      throw new Error('FOUND62_STATE_PROTOCOL: fixture state has an unknown protocol.');
    }
    return parsed as RehearsalState;
  } catch (error) {
    if (isMissing(error)) {
      return emptyState();
    }
    throw error;
  }
};

export const saveState = async (root: string, state: RehearsalState): Promise<void> => {
  await mkdir(root, { recursive: true, mode: 0o700 });
  await chmod(root, 0o700);
  const target = statePath(root);
  const temporary = `${target}.${randomUUID()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, target);
  await chmod(target, 0o600);
};

export type TrialTarget = {
  issue_id: string;
  title: string;
};

/**
 * The first observation persists the issue. Every retry/restart reuses it.
 * A supplied target pins the issue and title; a stored trial with a different
 * target is a state error, never a silent reassignment.
 */
export const ensureTrial = (
  state: RehearsalState,
  key: string,
  target?: TrialTarget,
): { trial: LogicalTrial; created: boolean } => {
  const existing = state.trials[key];
  if (existing) {
    if (
      target &&
      (existing.issue_id !== target.issue_id || existing.title !== target.title)
    ) {
      throw new Error(`FOUND62_ALLOCATOR: ${key} already holds a different fixture target.`);
    }
    return { trial: existing, created: false };
  }
  const sequence = state.next_sequence;
  state.next_sequence += 1;
  const issueId = target?.issue_id ?? `FOUND62-${String(sequence).padStart(4, '0')}`;
  const now = new Date().toISOString();
  const trial: LogicalTrial = {
    key,
    issue_id: issueId,
    title: target?.title ?? `Synthetic FOUND-62 issue ${issueId}`,
    sequence,
    created_at: now,
    updated_at: now,
  };
  state.trials[key] = trial;
  return { trial, created: true };
};

/**
 * A new process must not inherit an earlier process's live grant. Revoke every
 * active grant before a serial trial, plus record why it was revoked.
 */
export const revokeStaleGrants = (state: RehearsalState, now = Date.now()): number => {
  let revoked = 0;
  for (const grant of Object.values(state.grants)) {
    if (grant.revoked_at) {
      continue;
    }
    grant.revoked_at = new Date(now).toISOString();
    grant.revoked_reason = 'stale';
    revoked += 1;
  }
  return revoked;
};

export const issueGrant = (
  state: RehearsalState,
  trial: LogicalTrial,
  secret: string,
  ttlMs = 120_000,
  now = Date.now(),
): Grant => {
  const grant: Grant = {
    grant_id: `grant-${randomUUID()}`,
    trial_key: trial.key,
    issue_id: trial.issue_id,
    title: trial.title,
    secret_sha256: sha256(secret),
    issued_at: new Date(now).toISOString(),
    expires_at: new Date(now + ttlMs).toISOString(),
    revoked_at: null,
    revoked_reason: null,
  };
  state.grants[grant.grant_id] = grant;
  return grant;
};

export const revokeGrant = (
  state: RehearsalState,
  grantId: string,
  reason: string,
  now = Date.now(),
): boolean => {
  const grant = state.grants[grantId];
  if (!grant || grant.revoked_at) {
    return false;
  }
  grant.revoked_at = new Date(now).toISOString();
  grant.revoked_reason = reason;
  return true;
};

export const recordDecision = (state: RehearsalState, decision: GuardDecision): void => {
  state.guard_decisions.push(decision);
};

export const writeJson = async (path: string, value: unknown): Promise<void> => {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const temporary = `${path}.${randomUUID()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, path);
  await chmod(path, 0o600);
};

export const readJson = async <T>(path: string): Promise<T> =>
  JSON.parse(await readFile(path, 'utf8')) as T;
