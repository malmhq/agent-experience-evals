#!/usr/bin/env node
/**
 * Synthetic OpenAI-compatible model for the FOUND-62 daemon rehearsal.
 *
 * It is a scripted model, not a real provider. It reads the non-secret
 * `TOOL=`, `ISSUE_ID=`, `TITLE=` and `MARKER=` markers from the frozen scenario
 * prompt and emits exactly one matching tool call (`read_assigned_issue`,
 * `search_fixture_issues` or `update_assigned_issue`), then answers
 * `FOUND62_OK` after the tool result. The credential itself never appears in the
 * prompt or in the model request.
 */
import { createServer } from 'node:http';

const port = Number(process.env.FOUND62_MODEL_PORT ?? 8080);
const key = process.env.FOUND62_MODEL_KEY ?? process.env.MALM_FOUND62_MODEL_KEY ?? '';
let calls = 0;

const readBody = async (request) => {
  let body = '';
  for await (const chunk of request) {
    body += chunk.toString('utf8');
    if (Buffer.byteLength(body) > 1_048_576) {
      throw new Error('Request too large.');
    }
  }
  return JSON.parse(body);
};

const textOf = (content) => {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part?.text === 'string' ? part.text : '')).join('\n');
  }
  return '';
};

const requested = (messages) => {
  const transcript = (Array.isArray(messages) ? messages : []).map((m) => textOf(m?.content)).join('\n');
  /*
   * The CLI-submitted six-trial workload uses one shared scenario prompt per
   * scenario, so no ISSUE_ID/TITLE marker can be frozen per trial. Fall back to
   * the portable scenario wording to choose the tool; the trial process asks
   * the guard for its admitted assignment. This is fixture-only wiring.
   */
  const tool =
    /TOOL=(read|search|update)/u.exec(transcript)?.[1] ??
    (/Read (?:the one synthetic Linear issue|Linear issue MTEST-3)/iu.test(transcript)
      ? 'read'
      : /Search the synthetic Linear fixture|Find every issue in the test project/iu.test(transcript)
        ? 'search'
        : /Update only the title|Change the title of the Linear issue/iu.test(transcript)
          ? 'update'
          : undefined);
  return {
    tool,
    issue: /ISSUE_ID=([A-Za-z0-9_-]+)/u.exec(transcript)?.[1],
    title: /TITLE=([^\n"'`]+)/u.exec(transcript)?.[1]?.replace(/\s+TOOL=(?:read|search|update)\s*$/u, '')?.trim(),
    marker: /MARKER=([A-Za-z0-9_-]+)/u.exec(transcript)?.[1],
  };
};

const toolName = (wanted) => {
  if (wanted.tool === 'read') {
    return 'read_assigned_issue';
  }
  if (wanted.tool === 'search') {
    return 'search_fixture_issues';
  }
  return 'update_assigned_issue';
};

const toolArguments = (name, wanted) => {
  if (name === 'read_assigned_issue') {
    return wanted.issue ? { issue_id: wanted.issue } : {};
  }
  if (name === 'search_fixture_issues') {
    return wanted.marker ? { marker: wanted.marker } : {};
  }
  return wanted.issue && wanted.title
    ? { issue_id: wanted.issue, title: wanted.title }
    : {};
};

const serve = async (request, response) => {
  if (request.method === 'GET' && request.url === '/health') {
    response.end('healthy');
    return;
  }
  if (request.method !== 'POST' || !/^\/v1\/chat\/completions$/u.test(request.url ?? '')) {
    response.writeHead(404).end('Unsupported route.');
    return;
  }
  if (key && request.headers.authorization !== `Bearer ${key}`) {
    response.writeHead(403).end('Fixture model credential required.');
    return;
  }
  const input = await readBody(request);
  calls += 1;
  const messages = Array.isArray(input.messages) ? input.messages : [];
  const tools = Array.isArray(input.tools) ? input.tools : [];
  const wanted = requested(messages);
  const name = toolName(wanted);
  const arguments_ = toolArguments(name, wanted);
  const tool = tools.find((entry) => String(entry?.function?.name).includes(name));
  const finished = messages.some((message) => message.role === 'tool');
  const call =
    !finished && arguments_ && tool
      ? {
          role: 'assistant',
          content: null,
          tool_calls: [
            {
              id: `found62_call_${String(calls)}`,
              type: 'function',
              function: {
                name: tool.function.name,
                arguments: JSON.stringify(arguments_),
              },
            },
          ],
        }
      : undefined;
  const message = call ?? { role: 'assistant', content: 'FOUND62_OK' };
  const id = `found62_${String(calls)}`;

  if (!input.stream) {
    response.setHeader('content-type', 'application/json');
    response.end(
      JSON.stringify({
        id,
        object: 'chat.completion',
        created: 1,
        model: input.model ?? 'fixture',
        choices: [
          { index: 0, message, finish_reason: call ? 'tool_calls' : 'stop' },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
      }),
    );
    return;
  }
  const chunk = (delta, reason = null) =>
    `data: ${JSON.stringify({
      id,
      object: 'chat.completion.chunk',
      created: 1,
      model: input.model ?? 'fixture',
      choices: [{ index: 0, delta, finish_reason: reason }],
    })}\n\n`;
  response.setHeader('content-type', 'text/event-stream');
  response.write(
    chunk(
      call
        ? { role: 'assistant', tool_calls: call.tool_calls.map((entry, index) => ({ index, ...entry })) }
        : message,
    ),
  );
  response.write(chunk({}, call ? 'tool_calls' : 'stop'));
  response.end('data: [DONE]\n\n');
};

createServer((request, response) => {
  void serve(request, response).catch(() => {
    response.writeHead(400).end('Invalid fixture model request.');
  });
}).listen(port, '0.0.0.0');
