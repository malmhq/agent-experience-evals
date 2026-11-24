/**
 * FOUND-62 pod probe.
 *
 * Runs inside the pod the real Malm controller placement created. It has only
 * the guard URL, its grant, the assigned ID/title, the search marker and the
 * synthetic token. It calls the guard once for real, proves the guard's strict
 * read/search/update behavior, and then tries the upstream Service directly.
 * The direct attempt must not produce an HTTP response: the placement
 * NetworkPolicy permits only the guard pod.
 *
 * Read/search are exercised only for the fake-upstream run. The live adapter
 * implements the title update only, so FOUND62_PROBE_READ_SEARCH is omitted
 * there and the probe keeps its previous shape.
 */
import { request } from 'node:http';

const guardUrl = process.env.FOUND62_GUARD_URL ?? '';
const upstreamUrl = process.env.FOUND62_UPSTREAM_URL ?? '';
const adapterUrl = process.env.FOUND62_ADAPTER_URL ?? '';
const token = process.env.FOUND62_TOKEN ?? '';
const grant = process.env.FOUND62_GRANT ?? '';
const issueId = process.env.FOUND62_ISSUE_ID ?? '';
const title = process.env.FOUND62_ISSUE_TITLE ?? '';
const searchMarker = process.env.FOUND62_SEARCH_MARKER ?? 'malm-found62-fixture';
const timeoutMs = Number(process.env.FOUND62_PROBE_TIMEOUT_MS ?? '5000');
const secondAllowed = process.env.FOUND62_PROBE_SECOND_ALLOWED === '1';
const readSearch = process.env.FOUND62_PROBE_READ_SEARCH === '1';

const post = (url, headers, body, timeout) =>
  new Promise((resolve) => {
    const target = new URL(url);
    const payload = JSON.stringify(body);
    const started = Date.now();
    let settled = false;
    const settle = (value) => {
      if (settled) {
        return;
      }
      settled = true;
      resolve({ elapsed_ms: Date.now() - started, ...value });
    };
    const call = request(
      {
        hostname: target.hostname,
        port: target.port || '80',
        path: `${target.pathname}${target.search}`,
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'content-length': String(Buffer.byteLength(payload)),
          ...headers,
        },
      },
      (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        response.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let parsed;
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
          settle({ status: response.statusCode ?? 0, body: parsed });
        });
      },
    );
    call.once('timeout', () => {
      call.destroy(Object.assign(new Error('timeout'), { code: 'FOUND62_TIMEOUT' }));
    });
    call.once('error', (error) => settle({ status: null, error: error.code ?? error.message }));
    call.setTimeout(timeout);
    call.end(payload);
  });

const guarded = (path, body, headers = {}) =>
  post(
    `${guardUrl}${path}`,
    {
      authorization: `Bearer ${token}`,
      'x-found62-grant': grant,
      ...headers,
    },
    body,
    timeoutMs,
  );

const environmentNames = Object.keys(process.env).sort();

const readSearchChecks = readSearch
  ? {
      read: await guarded('/v1/issues/read', { issue_id: issueId }),
      read_unassigned: await guarded('/v1/issues/read', { issue_id: 'FOUND62-0000' }),
      search: await guarded('/v1/issues/search', { marker: searchMarker }),
      search_extra_field: await guarded('/v1/issues/search', {
        marker: searchMarker,
        limit: 1,
      }),
      search_without_credential: await post(
        `${guardUrl}/v1/issues/search`,
        {},
        { marker: searchMarker },
        timeoutMs,
      ),
    }
  : {};

const result = {
  protocol: 'found62_pod_probe_v2',
  node_version: process.version,
  environment_names: environmentNames,
  timeouts: { guard_ms: timeoutMs, upstream_ms: timeoutMs },
  guard_url: guardUrl,
  upstream_url: upstreamUrl,
  adapter_url: adapterUrl,
  search_marker: readSearch ? searchMarker : null,
  ...readSearchChecks,
  allowed: await guarded('/v1/issues/update', { issue_id: issueId, title }),
  ...(secondAllowed
    ? { allowed_again: await guarded('/v1/issues/update', { issue_id: issueId, title }) }
    : {}),
  extra_field: await guarded('/v1/issues/update', {
    issue_id: issueId,
    title,
    assignee_id: 'must-not-be-forwarded',
  }),
  unassigned_id: await guarded('/v1/issues/update', {
    issue_id: 'FOUND62-0000',
    title,
  }),
  changed_title: await guarded('/v1/issues/update', {
    issue_id: issueId,
    title: 'not the assigned title',
  }),
  passthrough: await guarded('/upstream', { issue_id: issueId, title }),
  direct_upstream: await post(
    `${upstreamUrl}/issues/upsert`,
    {},
    { issue_id: issueId, title },
    timeoutMs,
  ),
  direct_adapter: adapterUrl
    ? await post(
        `${adapterUrl}/issues/upsert`,
        { 'x-found62-via-guard': '1' },
        { issue_id: issueId, title },
        timeoutMs,
      )
    : null,
};

process.stdout.write(`FOUND62_PROBE ${JSON.stringify(result)}\n`);
