/**
 * FOUND-62 credentialed adapter refusal probe.
 *
 * Runs in the guard pod, the only source the adapter ingress allows. It proves
 * the adapter's own route, guard-header, field and target checks without
 * performing a write. It never receives a Linear credential.
 */
import { request } from 'node:http';

const adapterUrl = process.env.FOUND62_ADAPTER_URL ?? '';
const issueId = process.env.FOUND62_ISSUE_ID ?? '';
const title = process.env.FOUND62_ISSUE_TITLE ?? '';
const timeoutMs = Number(process.env.FOUND62_PROBE_TIMEOUT_MS ?? '5000');

const post = (path, headers, body, timeout) =>
  new Promise((resolve) => {
    if (!adapterUrl) {
      resolve({ status: null, error: 'FOUND62_ADAPTER_URL missing' });
      return;
    }
    const target = new URL(adapterUrl);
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
        path,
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

const result = {
  protocol: 'found62_adapter_probe_v1',
  adapter_url: adapterUrl,
  unguarded: await post('/issues/upsert', {}, { issue_id: issueId, title }, timeoutMs),
  graphql: await post('/graphql', { 'x-found62-via-guard': '1' }, {}, timeoutMs),
  extra_field: await post(
    '/issues/upsert',
    { 'x-found62-via-guard': '1' },
    { issue_id: issueId, title, description: 'must-not-be-accepted' },
    timeoutMs,
  ),
  unlisted: await post(
    '/issues/upsert',
    { 'x-found62-via-guard': '1' },
    { issue_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff', title },
    timeoutMs,
  ),
};

process.stdout.write(`FOUND62_ADAPTER_PROBE ${JSON.stringify(result)}\n`);
