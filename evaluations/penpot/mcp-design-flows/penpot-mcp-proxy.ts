#!/usr/bin/env -S pnpm exec tsx
/**
 * Local proxy for Penpot's hosted MCP server.
 *
 * Penpot authenticates the hosted MCP with a key in the URL query
 * (`/mcp/stream?userToken=KEY`). Intermesh can only send a header, and the key
 * must stay out of eval.json. This proxy listens on loopback, adds the key and
 * forwards to Penpot, so eval.json uses `http://host.docker.internal:<port>/mcp`
 * with no credential.
 *
 * Configuration (environment, or the `.env` file beside this script):
 *   PENPOT_MCP_KEY     required. Account -> Integrations -> MCP Server.
 *   PENPOT_BASE_URL    default https://design.penpot.app
 *   PENPOT_PROXY_PORT  default 4511
 *
 * Usage (from the repository root):
 *   pnpm exec tsx <this file> check   MCP initialize + tools/list, print tools
 *   pnpm exec tsx <this file> serve   run the proxy (default)
 *
 * The key is never logged. Note that Penpot MCP only works while a browser tab
 * has the target file open with the plugin connected (File -> MCP Server ->
 * Connect); tool listing works without it, tool execution does not.
 */
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

try {
  process.loadEnvFile(join(dirname(fileURLToPath(import.meta.url)), ".env"));
} catch {
  // No .env file: rely on the process environment.
}

const key = process.env["PENPOT_MCP_KEY"];
const base = (
  process.env["PENPOT_BASE_URL"] ?? "https://design.penpot.app"
).replace(/\/$/, "");
const port = Number(process.env["PENPOT_PROXY_PORT"] ?? 4511);
if (!key) {
  console.error(
    "error: PENPOT_MCP_KEY is not set (environment or .env beside this script)",
  );
  process.exit(1);
}
const upstreamUrl = `${base}/mcp/stream?userToken=${encodeURIComponent(key)}`;

const FORWARD_REQUEST = [
  "accept",
  "content-type",
  "mcp-session-id",
  "mcp-protocol-version",
  "last-event-id",
];
const FORWARD_RESPONSE = [
  "content-type",
  "mcp-session-id",
  "mcp-protocol-version",
  "retry-after",
  "cache-control",
];

function serve(): void {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname !== "/mcp") {
      response.writeHead(404).end();
      return;
    }
    if (!["GET", "POST", "DELETE"].includes(request.method ?? "")) {
      response.writeHead(405, { allow: "GET, POST, DELETE" }).end();
      return;
    }
    const headers = new Headers();
    for (const name of FORWARD_REQUEST) {
      const value = request.headers[name];
      if (typeof value === "string") headers.set(name, value);
    }
    const controller = new AbortController();
    response.once("close", () => controller.abort());
    fetch(upstreamUrl, {
      method: request.method ?? "POST",
      headers,
      ...(request.method === "POST"
        ? { body: Readable.toWeb(request) as ReadableStream, duplex: "half" }
        : {}),
      redirect: "error",
      signal: controller.signal,
    } as RequestInit)
      .then(async (upstream) => {
        const out: Record<string, string> = {};
        for (const name of FORWARD_RESPONSE) {
          const value = upstream.headers.get(name);
          if (value !== null) out[name] = value;
        }
        response.writeHead(upstream.status, out);
        if (upstream.body)
          await pipeline(Readable.fromWeb(upstream.body as never), response);
        else response.end();
      })
      .catch(() => {
        if (!response.headersSent) response.writeHead(502);
        response.end();
      });
  });
  server.listen(port, "127.0.0.1", () => {
    console.log(
      `Penpot MCP proxy on http://127.0.0.1:${port}/mcp -> ${base}/mcp/stream`,
    );
  });
}

async function rpc(
  body: object,
  sessionId?: string,
): Promise<{ res: Response; result: unknown }> {
  const res = await fetch(upstreamUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(sessionId ? { "mcp-session-id": sessionId } : {}),
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  const payload = (res.headers.get("content-type") ?? "").includes(
    "text/event-stream",
  )
    ? text
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .at(-1)
    : text;
  let result: unknown;
  try {
    const message = JSON.parse(payload ?? "null") as {
      result?: unknown;
      error?: { message?: string };
    } | null;
    if (message?.error)
      throw new Error(`MCP error: ${message.error.message ?? "unknown"}`);
    result = message?.result;
  } catch (error) {
    if (!res.ok)
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`, {
        cause: error,
      });
    throw error;
  }
  return { res, result };
}

async function check(): Promise<void> {
  const init = await rpc({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "agent-experience-evals", version: "0.1.0" },
    },
  });
  const sessionId = init.res.headers.get("mcp-session-id") ?? undefined;
  const info = init.result as {
    serverInfo?: { name?: string; version?: string };
    instructions?: string;
  };
  console.log(
    `initialize ok: ${info.serverInfo?.name ?? "?"} ${info.serverInfo?.version ?? ""}`.trim(),
  );
  console.log(
    `server instructions: ${info.instructions ? `${info.instructions.length} chars` : "none"}`,
  );
  await fetch(upstreamUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(sessionId ? { "mcp-session-id": sessionId } : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "notifications/initialized",
    }),
  });
  const list = await rpc(
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    sessionId,
  );
  const tools =
    (list.result as { tools?: { name: string; description?: string }[] })
      .tools ?? [];
  console.log(`tools/list ok: ${tools.length} tools`);
  for (const tool of tools)
    console.log(
      `- ${tool.name}: ${(tool.description ?? "").replace(/\s+/g, " ").slice(0, 110)}`,
    );
}

const command = process.argv[2] ?? "serve";
if (command === "check") {
  await check().catch((error: unknown) => {
    console.error(
      `error: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  });
} else if (command === "serve") {
  serve();
} else {
  console.error("usage: penpot-mcp-proxy.ts check | serve");
  process.exit(1);
}
