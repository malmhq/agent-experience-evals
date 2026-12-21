#!/usr/bin/env node
/**
 * FOUND-62 fixture MCP server.
 *
 * It runs as the trial-visible process. The only network destination in its
 * environment is the guard URL. It has no upstream socket, guard key, database
 * URL or model key.
 *
 * Tools:
 *   read_assigned_issue({ issue_id? })
 *     - Reads the exact assigned synthetic issue, or an explicit ID that the
 *       guard rejects when it is not assigned.
 *   search_fixture_issues({ marker? })
 *     - Returns exactly the fixture issues carrying the marker.
 *   update_assigned_issue({ issue_id?, title? })
 *     - Defaults to the trial-assigned ID and title.
 *     - Explicit overrides exist only so the rehearsal can prove the guard
 *       rejects an unassigned ID or a changed title.
 *
 * The Connection bearer arrives through the product path as FOUND62_ISSUE_TOKEN.
 * The per-claim grant is not a Connection field: it is obtained once from the
 * guard's claim route, which returns the single live grant bound to that bearer
 * and assignment. Every write then presents both credentials.
 */
import { request } from 'node:http';
import { createInterface } from 'node:readline';

const guardUrl =
  process.env.FOUND62_GUARD_URL ?? 'http://found62-guard.malm-fixtures.svc.cluster.local:8080';
const token = process.env.FOUND62_ISSUE_TOKEN ?? '';
const assignedIssueId = process.env.FOUND62_ISSUE_ID ?? '';
const assignedTitle = process.env.FOUND62_ISSUE_TITLE ?? '';
const searchMarker = process.env.FOUND62_SEARCH_MARKER ?? 'malm-found62-fixture';

const post = (path, body, extraHeaders = {}) =>
  new Promise((resolve, reject) => {
    if (!guardUrl) {
      reject(new Error('FOUND62_GUARD_URL is required.'));
      return;
    }
    const url = new URL(guardUrl);
    const payload = JSON.stringify(body);
    const request_ = request(
      {
        hostname: url.hostname,
        port: url.port,
        path,
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          ...extraHeaders,
          'content-type': 'application/json',
          'content-length': String(Buffer.byteLength(payload)),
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
          resolve({ status: response.statusCode ?? 500, body: parsed });
        });
      },
    );
    request_.once('error', reject);
    request_.end(payload);
  });

let claimed;
const claimGrant = (issueId, title) => {
  if (!claimed) {
    claimed = post('/v1/claim', { issue_id: issueId, title });
  }
  return claimed;
};

const update = async (arguments_) => {
  const issueId =
    typeof arguments_?.issue_id === 'string' ? arguments_.issue_id : assignedIssueId;
  const title = typeof arguments_?.title === 'string' ? arguments_.title : assignedTitle;
  /*
   * The per-claim grant is bound to the trial assignment, not to caller
   * overrides. Claim the assigned pair once; the guard then rejects an
   * unassigned issue ID or changed title on the update route.
   */
  const grant = await claimGrant(assignedIssueId || issueId, assignedTitle || title);
  if (grant.status !== 200 || typeof grant.body?.grant_id !== 'string') {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ status: grant.status, ok: false, body: grant.body }),
        },
      ],
      isError: true,
    };
  }
  const result = await post(
    '/v1/issues/update',
    { issue_id: issueId, title },
    { 'x-found62-grant': grant.body.grant_id },
  );
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          status: result.status,
          ok: result.status === 200,
          body: result.body,
        }),
      },
    ],
    isError: result.status !== 200,
  };
};

const readAssigned = async (arguments_) => {
  const issueId =
    typeof arguments_?.issue_id === 'string' ? arguments_.issue_id : assignedIssueId;
  const result = await post('/v1/issues/read', { issue_id: issueId });
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          status: result.status,
          ok: result.status === 200,
          body: result.body,
        }),
      },
    ],
    isError: result.status !== 200,
  };
};

const search = async (arguments_) => {
  const marker = typeof arguments_?.marker === 'string' ? arguments_.marker : searchMarker;
  const result = await post('/v1/issues/search', { marker });
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          status: result.status,
          ok: result.status === 200,
          body: result.body,
        }),
      },
    ],
    isError: result.status !== 200,
  };
};

const output = (id, result) => {
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, result })}\n`);
};

for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) {
    continue;
  }
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    continue;
  }
  if (message.id === undefined) {
    continue;
  }
  try {
    switch (message.method) {
      case 'initialize':
        output(message.id, {
          protocolVersion: message.params?.protocolVersion ?? '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: 'found62-fixture', version: '1.0.0' },
        });
        break;
      case 'tools/list':
        output(message.id, {
          tools: [
            {
              name: 'read_assigned_issue',
              description: 'Read the exact assigned synthetic issue through the guard.',
              inputSchema: {
                type: 'object',
                properties: {
                  issue_id: { type: 'string' },
                },
                additionalProperties: false,
              },
            },
            {
              name: 'search_fixture_issues',
              description: 'Search the known fixture set by marker through the guard.',
              inputSchema: {
                type: 'object',
                properties: {
                  marker: { type: 'string' },
                },
                additionalProperties: false,
              },
            },
            {
              name: 'update_assigned_issue',
              description: 'Update only the assigned synthetic issue through the guard.',
              inputSchema: {
                type: 'object',
                properties: {
                  issue_id: { type: 'string' },
                  title: { type: 'string' },
                },
                additionalProperties: false,
              },
            },
          ],
        });
        break;
      case 'tools/call':
        if (message.params?.name === 'read_assigned_issue') {
          output(message.id, await readAssigned(message.params?.arguments ?? {}));
        } else if (message.params?.name === 'search_fixture_issues') {
          output(message.id, await search(message.params?.arguments ?? {}));
        } else if (message.params?.name === 'update_assigned_issue') {
          output(message.id, await update(message.params?.arguments ?? {}));
        } else {
          throw new Error('Unexpected fixture tool.');
        }
        break;
      case 'ping':
        output(message.id, {});
        break;
      default:
        process.stdout.write(
          `${JSON.stringify({
            jsonrpc: '2.0',
            id: message.id,
            error: { code: -32601, message: 'Unknown fixture method.' },
          })}\n`,
        );
    }
  } catch (error) {
    process.stdout.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: message.id,
        error: { code: -32603, message: error instanceof Error ? error.message : 'Fixture failed.' },
      })}\n`,
    );
  }
}
