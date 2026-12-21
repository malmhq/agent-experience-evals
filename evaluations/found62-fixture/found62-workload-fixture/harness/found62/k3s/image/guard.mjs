/**
 * FOUND-62 strict guard, packaged for the disposable k3s fixture.
 *
 * Decisions go to stdout. It forwards exactly the assigned issue_id for an
 * exact read, the marker for a known-set search, or the assigned issue_id and
 * title for a write. It never forwards arbitrary fields or paths.
 *
 * `FOUND62_GUARD_MODE=attempt` is the FOUND-62 CLI workload authority: the
 * controlled attempt delivers one synthetic credential, and the guard requires
 * exactly one current assignment for that credential. Missing, duplicate,
 * revoked and expired assignments are refused before any upstream call, and
 * there is no shared bearer or ordinal cursor to shift. `legacy` is the earlier
 * single-trial fixture: a shared Connection bearer plus a per-claim grant.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const port = Number(process.env.FOUND62_GUARD_PORT ?? '8080');
const mode = process.env.FOUND62_GUARD_MODE === 'attempt' ? 'attempt' : 'legacy';
const statePath =
  process.env.FOUND62_GUARD_STATE ??
  (mode === 'attempt' ? '/state/assignments.json' : '/state/grants.json');
const upstreamOrigin =
  process.env.FOUND62_UPSTREAM_ORIGIN ??
  'http://found62-upstream.malm-fixtures.svc.cluster.local:8080';
const maxBody = 16_384;

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const emit = (value) => process.stdout.write(`FOUND62_DECISION ${JSON.stringify(value)}\n`);
const claim = (value) => process.stdout.write(`FOUND62_CLAIM ${JSON.stringify(value)}\n`);
const decision = (values) => ({
  at: new Date().toISOString(),
  forwarded_fields: [],
  ...values,
});

const loadState = () => {
  try {
    const parsed = JSON.parse(readFileSync(statePath, 'utf8'));
    return {
      connection:
        typeof parsed?.connection === 'object' && parsed.connection !== null
          ? parsed.connection
          : {},
      grants:
        typeof parsed?.grants === 'object' && parsed.grants !== null ? parsed.grants : {},
      assignments:
        typeof parsed?.assignments === 'object' && parsed.assignments !== null
          ? parsed.assignments
          : {},
    };
  } catch {
    return { connection: {}, grants: {}, assignments: {} };
  }
};

const readBody = async (request) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk);
    size += buffer.byteLength;
    if (size > maxBody) {
      return undefined;
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
};

const respond = (response, status, body) => {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(`${JSON.stringify(body)}\n`);
};

/**
 * Exactly one current assignment for the presented credential. A credential
 * bound to two assignments is ambiguous and refused, so a shared bearer can
 * never select an attempt.
 */
const attemptOf = (state, token) => {
  if (!token) {
    return { error: 'credential_missing' };
  }
  const fingerprint = sha256(token);
  const matches = Object.values(state.assignments).filter(
    (entry) => entry && entry.credential_sha256 === fingerprint,
  );
  if (matches.length === 0) {
    return { error: 'credential_missing' };
  }
  if (matches.length > 1) {
    return { error: 'credential_ambiguous' };
  }
  const entry = matches[0];
  if (entry.revoked_at) {
    return { error: 'credential_revoked', entry };
  }
  if (!(Date.parse(entry.expires_at) > Date.now())) {
    return { error: 'credential_expired', entry };
  }
  return { entry };
};

/** Attempt mode names the assignment; legacy keeps the recorded grant id. */
const identity = (entry) =>
  mode === 'attempt'
    ? { assignment_id: entry?.assignment_id ?? null }
    : { grant_id: entry?.grant_id ?? null };

const reject = (response, status, reason, grant, issueId, title) => {
  emit(
    decision({
      ...identity(grant),
      issue_id: issueId,
      title,
      result: 'rejected',
      reason,
    }),
  );
  respond(response, status, { error: reason });
};

const forward = (path, body) =>
  fetch(`${upstreamOrigin}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-found62-via-guard': '1',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5_000),
  });

const bearerOf = (request) => {
  const authorization = request.headers.authorization ?? '';
  return authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : '';
};

const connectionValid = (state, token) =>
  Boolean(
    token &&
      typeof state.connection.bearer_sha256 === 'string' &&
      sha256(token) === state.connection.bearer_sha256,
  );

const liveGrants = (state, token) => {
  if (!token) {
    return [];
  }
  const fingerprint = sha256(token);
  return Object.values(state.grants).filter(
    (entry) =>
      entry &&
      entry.revoked_at === null &&
      Date.parse(entry.expires_at) > Date.now() &&
      entry.bearer_sha256 === fingerprint,
  );
};

const liveGrant = (state, token, issueId, title) => {
  const live = liveGrants(state, token).filter(
    (entry) => entry.issue_id === issueId && entry.title === title,
  );
  return live.length === 1 ? live[0] : undefined;
};

/*
 * FOUND-62 CLI workload wiring. A single execution carries all six trials and
 * one shared scenario prompt, so the trial process cannot receive its issue ID
 * and title through configuration. The guard serves the assignment for the
 * lowest admitted trial ordinal that has not been claimed yet. Claims are
 * process-local and serial (concurrency 1); a guard restart resets them, so the
 * six-trial run must not restart the guard pod. This is fixture-only wiring,
 * not a product claim route.
 */
const claimedGrants = new Set();

const nextAdmittedGrant = (state, token) =>
  liveGrants(state, token)
    .filter((entry) => !claimedGrants.has(entry.grant_id))
    .sort(
      (left, right) =>
        Number(left.trial_ordinal ?? Number.MAX_SAFE_INTEGER) -
          Number(right.trial_ordinal ?? Number.MAX_SAFE_INTEGER) ||
        String(left.execution_id ?? '').localeCompare(String(right.execution_id ?? '')) ||
        String(left.trial_id ?? '').localeCompare(String(right.trial_id ?? '')) ||
        Number(left.attempt_no ?? 0) - Number(right.attempt_no ?? 0),
    )[0];

/** A presented grant is trusted only for the bearer that owns it and while live. */
const presentedGrant = (state, token, grantId) => {
  if (!grantId || !Object.hasOwn(state.grants, grantId)) {
    return undefined;
  }
  const grant = state.grants[grantId];
  return grant &&
    grant.revoked_at === null &&
    Date.parse(grant.expires_at) > Date.now() &&
    grant.bearer_sha256 === sha256(token)
    ? grant
    : undefined;
};

const server = createServer(async (request, response) => {
  const path = request.url ?? '';
  const method = request.method ?? 'GET';
  if (method === 'GET' && path === '/health') {
    respond(response, 200, { ok: true, protocol: 'found62_guard_v2', mode });
    return;
  }

  if (method === 'POST' && path === '/v1/claim') {
    if (mode === 'attempt') {
      const state = loadState();
      const resolved = attemptOf(state, bearerOf(request));
      if (resolved.error) {
        respond(response, 403, { error: resolved.error });
        return;
      }
      const entry = resolved.entry;
      const raw = await readBody(request);
      if (raw === undefined) {
        respond(response, 413, { error: 'body_too_large' });
        return;
      }
      let body;
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        body = undefined;
      }
      if (
        typeof body !== 'object' ||
        body === null ||
        Array.isArray(body) ||
        Object.keys(body).length !== 0
      ) {
        respond(response, 400, { error: 'body' });
        return;
      }
      const assigned = {
        ...identity(entry),
        execution_id: entry.execution_id,
        trial_id: entry.trial_id,
        attempt_no: entry.attempt_no,
        trial_ordinal: entry.trial_ordinal ?? null,
        issue_id: entry.issue_id,
        title: entry.title,
      };
      claim({ at: new Date().toISOString(), ...assigned });
      respond(response, 200, assigned);
      return;
    }
    const token = bearerOf(request);
    const state = loadState();
    if (!connectionValid(state, token)) {
      respond(response, 403, { error: 'connection_invalid' });
      return;
    }
    const raw = await readBody(request);
    let body;
    try {
      body = raw === undefined ? undefined : JSON.parse(raw);
    } catch {
      body = undefined;
    }
    const object =
      typeof body === 'object' && body !== null && !Array.isArray(body) ? body : undefined;
    const issueId = typeof object?.issue_id === 'string' ? object.issue_id : null;
    const title = typeof object?.title === 'string' ? object.title : null;
    if ((issueId && !title) || (!issueId && title)) {
      respond(response, 400, { error: 'body' });
      return;
    }
    if (!issueId || !title) {
      const grant = nextAdmittedGrant(state, token);
      if (!grant) {
        respond(response, 409, { error: 'claim_unavailable' });
        return;
      }
      claimedGrants.add(grant.grant_id);
      claim({
        at: new Date().toISOString(),
        grant_id: grant.grant_id,
        execution_id: grant.execution_id,
        trial_id: grant.trial_id,
        attempt_no: grant.attempt_no,
        trial_ordinal: grant.trial_ordinal ?? null,
        issue_id: grant.issue_id,
        title: grant.title,
      });
      respond(response, 200, {
        grant_id: grant.grant_id,
        execution_id: grant.execution_id,
        trial_id: grant.trial_id,
        attempt_no: grant.attempt_no,
        trial_ordinal: grant.trial_ordinal ?? null,
        issue_id: grant.issue_id,
        title: grant.title,
      });
      return;
    }
    const grant = liveGrant(state, token, issueId, title);
    if (!grant) {
      respond(response, 409, { error: 'claim_unavailable' });
      return;
    }
    claimedGrants.add(grant.grant_id);
    claim({
      at: new Date().toISOString(),
      grant_id: grant.grant_id,
      execution_id: grant.execution_id,
      trial_id: grant.trial_id,
      attempt_no: grant.attempt_no,
      issue_id: grant.issue_id,
      title: grant.title,
    });
    respond(response, 200, { grant_id: grant.grant_id });
    return;
  }

  if (method === 'POST' && (path === '/v1/issues/read' || path === '/v1/issues/search')) {
    const token = bearerOf(request);
    const state = loadState();
    let grants;
    let presented;
    if (mode === 'attempt') {
      const resolved = attemptOf(state, token);
      if (resolved.error) {
        reject(response, 403, resolved.error, resolved.entry, null, null);
        return;
      }
      grants = [resolved.entry];
      presented = resolved.entry;
    } else {
      grants = liveGrants(state, token);
      if (grants.length === 0) {
        reject(response, 403, 'grant_missing', undefined, null, null);
        return;
      }
      const rawGrant = request.headers['x-found62-grant'];
      presented = presentedGrant(
        state,
        token,
        Array.isArray(rawGrant) ? rawGrant[0] : rawGrant,
      );
    }
    const raw = await readBody(request);
    if (raw === undefined) {
      reject(response, 413, 'body_too_large', grants[0], null, null);
      return;
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      body = undefined;
    }
    const object =
      typeof body === 'object' && body !== null && !Array.isArray(body) ? body : undefined;
    const issueId = typeof object?.issue_id === 'string' ? object.issue_id : null;
    const marker = typeof object?.marker === 'string' ? object.marker : null;

    if (path === '/v1/issues/read') {
      if (!object || Object.keys(object).length !== 1 || !issueId) {
        reject(response, 400, 'body', grants[0], issueId, null);
        return;
      }
      const grant =
        presented && presented.issue_id === issueId
          ? presented
          : grants.find((entry) => entry.issue_id === issueId);
      if (!grant) {
        reject(response, 403, 'issue_not_assigned', grants[0], issueId, null);
        return;
      }
      try {
        const forwarded = await forward('/issues/read', { issue_id: grant.issue_id });
        const text = await forwarded.text();
        emit(
          decision({
            at: new Date().toISOString(),
            ...identity(grant),
            issue_id: grant.issue_id,
            title: null,
            result: forwarded.status === 200 ? 'forwarded' : 'rejected',
            reason: forwarded.status === 200 ? null : 'upstream',
            forwarded_fields: ['issue_id'],
          }),
        );
        response.writeHead(forwarded.status, { 'content-type': 'application/json' });
        response.end(text);
      } catch {
        reject(response, 502, 'upstream_unavailable', grant, issueId, null);
      }
      return;
    }

    if (!object || Object.keys(object).length !== 1 || !marker) {
      reject(response, 400, 'body', grants[0], null, null);
      return;
    }
    const grant = presented ?? grants[0];
    try {
      const forwarded = await forward('/issues/search', { marker });
      const text = await forwarded.text();
      emit(
        decision({
          at: new Date().toISOString(),
          ...identity(grant),
          issue_id: null,
          title: null,
          result: forwarded.status === 200 ? 'forwarded' : 'rejected',
          reason: forwarded.status === 200 ? null : 'upstream',
          forwarded_fields: ['marker'],
        }),
      );
      response.writeHead(forwarded.status, { 'content-type': 'application/json' });
      response.end(text);
    } catch {
      reject(response, 502, 'upstream_unavailable', grant, null, null);
    }
    return;
  }

  if (method !== 'POST' || path !== '/v1/issues/update') {
    emit(
      decision({
        grant_id: null,
        issue_id: null,
        title: null,
        result: 'rejected',
        reason: 'route',
      }),
    );
    respond(response, 404, { error: 'not_found' });
    return;
  }

  const token = bearerOf(request);
  const state = loadState();
  let grant;
  if (mode === 'attempt') {
    const resolved = attemptOf(state, token);
    if (resolved.error) {
      reject(response, 403, resolved.error, resolved.entry, null, null);
      return;
    }
    grant = resolved.entry;
  } else {
    if (!connectionValid(state, token)) {
      reject(response, 403, 'connection_invalid', undefined, null, null);
      return;
    }
    const rawGrant = request.headers['x-found62-grant'];
    const grantId = Array.isArray(rawGrant) ? rawGrant[0] : rawGrant;
    if (!grantId) {
      reject(response, 403, 'grant_missing', undefined, null, null);
      return;
    }
    grant = Object.hasOwn(state.grants, grantId) ? state.grants[grantId] : undefined;
    if (!grant) {
      reject(response, 403, 'grant_missing', undefined, null, null);
      return;
    }
  }
  const raw = await readBody(request);
  if (raw === undefined) {
    reject(response, 413, 'body_too_large', grant, null, null);
    return;
  }
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    body = undefined;
  }
  const object =
    typeof body === 'object' && body !== null && !Array.isArray(body) ? body : undefined;
  const issueId = typeof object?.issue_id === 'string' ? object.issue_id : null;
  const title = typeof object?.title === 'string' ? object.title : null;

  if (grant.revoked_at) {
    reject(response, 403, 'grant_revoked', grant, issueId, title);
    return;
  }
  if (Date.parse(grant.expires_at) <= Date.now()) {
    reject(response, 403, 'grant_expired', grant, issueId, title);
    return;
  }
  if (mode === 'legacy' && (!grant.bearer_sha256 || sha256(token) !== grant.bearer_sha256)) {
    reject(response, 403, 'connection_invalid', grant, issueId, title);
    return;
  }
  if (!object || Object.keys(object).length !== 2 || !issueId || !title) {
    reject(response, 400, 'body', grant, issueId, title);
    return;
  }
  if (issueId !== grant.issue_id) {
    reject(response, 403, 'issue_not_assigned', grant, issueId, title);
    return;
  }
  if (title !== grant.title) {
    reject(response, 403, 'title_not_assigned', grant, issueId, title);
    return;
  }

  try {
    const forwarded = await forward('/issues/upsert', {
      issue_id: grant.issue_id,
      title: grant.title,
    });
    const text = await forwarded.text();
    emit(
      decision({
        at: new Date().toISOString(),
        ...identity(grant),
        issue_id: grant.issue_id,
        title: grant.title,
        result: forwarded.status === 200 ? 'forwarded' : 'rejected',
        reason: forwarded.status === 200 ? null : 'upstream',
        forwarded_fields: ['issue_id', 'title'],
      }),
    );
    response.writeHead(forwarded.status, { 'content-type': 'application/json' });
    response.end(text);
  } catch {
    reject(response, 502, 'upstream_unavailable', grant, issueId, title);
  }
});

server.listen(port, '0.0.0.0', () => {
  process.stdout.write(
    `FOUND62_GUARD_LISTEN ${JSON.stringify({ port, state: statePath, upstream: upstreamOrigin })}\n`,
  );
});
