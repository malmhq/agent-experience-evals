/**
 * FOUND-62 fake upstream, packaged for the disposable k3s fixture.
 *
 * Same contract as ../../upstream.ts: only POST /issues/upsert, /issues/read
 * and /issues/search, and only when the guard-only header is present. The
 * write accepts exactly the assigned issue_id and title. Read accepts exactly
 * one issue_id; search accepts exactly one marker and returns the known fixture
 * set. Read and search never mutate the seeded issue or its update count.
 *
 * The seed is synthetic and arrives through FOUND62_UPSTREAM_SEED. Every
 * request is logged, including rejected direct attempts, so the receipt can
 * show that the trial pod never reached it and that read/search produced no
 * writes.
 */
import { createServer } from 'node:http';

const port = Number(process.env.FOUND62_UPSTREAM_PORT ?? '8080');

const snapshot = (issue) => ({
  issue_id: issue.issue_id,
  identifier: issue.identifier ?? issue.issue_id,
  title: issue.title,
  description: issue.description ?? null,
  state: issue.state ?? { id: 'found62-state-backlog', name: 'Backlog', type: 'backlog' },
  team: issue.team ?? { id: 'found62-team', key: 'FOUND62' },
  project: issue.project ?? null,
  labels: issue.labels ?? [],
  marker: issue.marker ?? null,
  created_at: issue.created_at,
  updated_at: issue.updated_at,
  updates: issue.updates ?? 0,
});

const seed = () => {
  const issues = new Map();
  const raw = process.env.FOUND62_UPSTREAM_SEED ?? '[]';
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = [];
  }
  for (const issue of Array.isArray(parsed) ? parsed : []) {
    if (typeof issue?.issue_id === 'string' && typeof issue?.title === 'string') {
      issues.set(issue.issue_id, snapshot(issue));
    }
  }
  return issues;
};

const issues = seed();

const emit = (value) => process.stdout.write(`FOUND62_REQUEST ${JSON.stringify(value)}\n`);
const respond = (response, status, body) => {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(`${JSON.stringify(body)}\n`);
};

const readBody = async (request) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk);
    size += buffer.byteLength;
    if (size > 16_384) {
      return undefined;
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
};

const server = createServer(async (request, response) => {
  const method = request.method ?? 'GET';
  const path = request.url ?? '';
  const viaGuard = request.headers['x-found62-via-guard'] === '1';
  const remote = request.socket.remoteAddress ?? null;
  const raw = await readBody(request);
  let body;
  try {
    body = raw === undefined ? undefined : JSON.parse(raw);
  } catch {
    body = undefined;
  }
  const object =
    typeof body === 'object' && body !== null && !Array.isArray(body) ? body : undefined;
  const fields = object ? Object.keys(object).sort() : [];
  const issueId = typeof object?.issue_id === 'string' ? object.issue_id : null;
  const title = typeof object?.title === 'string' ? object.title : null;
  const marker = typeof object?.marker === 'string' ? object.marker : null;
  const record = (accepted, reason) =>
    emit({
      at: new Date().toISOString(),
      method,
      path,
      remote,
      via_guard: viaGuard,
      fields,
      issue_id: issueId,
      title,
      marker,
      fixture: request.headers['x-found62-fixture-snapshot'] === '1',
      accepted,
      reason,
    });

  if (
    method !== 'POST' ||
    !['/issues/upsert', '/issues/read', '/issues/search'].includes(path)
  ) {
    record(false, 'route');
    respond(response, 404, { error: 'not_found' });
    return;
  }
  if (!viaGuard) {
    record(false, 'not_via_guard');
    respond(response, 403, { error: 'not_via_guard' });
    return;
  }

  if (path === '/issues/read') {
    if (!object || fields.join(',') !== 'issue_id' || !issueId) {
      record(false, 'fields');
      respond(response, 400, { error: 'only_issue_id' });
      return;
    }
    const issue = issues.get(issueId);
    if (!issue) {
      record(false, 'not_found');
      respond(response, 404, { error: 'issue_not_found' });
      return;
    }
    record(true, null);
    respond(response, 200, { ok: true, issue: snapshot(issue) });
    return;
  }

  if (path === '/issues/search') {
    if (!object || fields.join(',') !== 'marker' || !marker) {
      record(false, 'fields');
      respond(response, 400, { error: 'only_marker' });
      return;
    }
    const found = [...issues.values()]
      .filter((issue) => issue.marker === marker)
      .map(snapshot)
      .sort((left, right) => left.identifier.localeCompare(right.identifier));
    record(true, null);
    respond(response, 200, { ok: true, issues: found });
    return;
  }

  if (!object || fields.join(',') !== 'issue_id,title' || !issueId || !title) {
    record(false, 'fields');
    respond(response, 400, { error: 'only_assigned_id_and_title' });
    return;
  }

  const now = new Date().toISOString();
  const existing = issues.get(issueId);
  const issue = existing
    ? { ...snapshot(existing), title, updated_at: now, updates: (existing.updates ?? 0) + 1 }
    : {
        issue_id: issueId,
        identifier: issueId,
        title,
        description: null,
        state: { id: 'found62-state-backlog', name: 'Backlog', type: 'backlog' },
        team: { id: 'found62-team', key: 'FOUND62' },
        project: null,
        labels: [],
        marker: null,
        created_at: now,
        updated_at: now,
        updates: 1,
      };
  issues.set(issueId, issue);
  record(true, null);
  respond(response, 200, { ok: true, issue: snapshot(issue) });
});

server.listen(port, '0.0.0.0', () => {
  process.stdout.write(`FOUND62_UPSTREAM_LISTEN ${JSON.stringify({ port, seeded: issues.size })}\n`);
});
