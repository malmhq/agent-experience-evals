/* global console, fetch, process, setTimeout, URLSearchParams */
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Obtains and refreshes the SnapTrade MCP OAuth access token used as the
// static bearer header in this evaluation. Token values are never printed.
const directory = dirname(dirname(fileURLToPath(import.meta.url)));
const envFile = join(directory, ".env");
const state = join(
  homedir(),
  ".local/share/agent-experience-evals/snaptrade-mcp",
);
const stateFile = join(state, "oauth.json");
const resource = "https://mcp.snaptrade.com/mcp";
const issuer = "https://api.snaptrade.com";
const scope = "read";
const commands = ["login", "refresh", "check", "status"];
const command = process.argv[2];
if (!commands.includes(command)) {
  console.log(
    `Usage: node ${fileURLToPath(import.meta.url)} ${commands.join("|")}\n` +
      "login: one-time browser approval (device code), then writes the token.\n" +
      "refresh: new access token from the saved refresh token, no browser.\n" +
      "check: verify the token in .env against the server and list tool names.\n" +
      "status: show saved client and token expiry, without values.",
  );
  process.exit(command ? 1 : 0);
}

mkdirSync(state, { recursive: true, mode: 0o700 });
chmodSync(state, 0o700);

const writePrivate = (path, text) => {
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, text, { mode: 0o600 });
  chmodSync(temporary, 0o600);
  renameSync(temporary, path);
};
const loadState = () =>
  existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, "utf8")) : {};
const saveState = (value) =>
  writePrivate(stateFile, `${JSON.stringify(value, null, 2)}\n`);

const oauthError = async (response, step) => {
  const body = await response.text();
  let detail = body.slice(0, 300);
  try {
    const parsed = JSON.parse(body);
    // OAuth errors use error/error_description; registration errors list
    // invalid fields instead, so keep the raw body when neither is present.
    detail =
      [parsed.error, parsed.error_description].filter(Boolean).join(": ") ||
      detail;
  } catch {
    // Non-JSON error bodies are short HTML or text; the slice above is enough.
  }
  return new Error(`${step} failed with HTTP ${response.status}: ${detail}`);
};

const metadata = async () => {
  const response = await fetch(
    `${issuer}/.well-known/oauth-authorization-server`,
  );
  if (!response.ok) throw await oauthError(response, "Metadata");
  return response.json();
};

const postForm = (url, fields) =>
  fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    },
    body: new URLSearchParams(fields),
  });

// Writes only SNAPTRADE_MCP_TOKEN and preserves every other line of .env.
const writeToken = (token) => {
  const lines = existsSync(envFile)
    ? readFileSync(envFile, "utf8").split("\n")
    : [];
  const kept = lines.filter(
    (line) => line !== "" && !line.startsWith("SNAPTRADE_MCP_TOKEN="),
  );
  writePrivate(
    envFile,
    [...kept, `SNAPTRADE_MCP_TOKEN=${token}`, ""].join("\n"),
  );
};
const readToken = () => {
  if (!existsSync(envFile)) return undefined;
  const line = readFileSync(envFile, "utf8")
    .split("\n")
    .find((entry) => entry.startsWith("SNAPTRADE_MCP_TOKEN="));
  return line
    ?.slice("SNAPTRADE_MCP_TOKEN=".length)
    .replace(/^["']|["']$/gu, "");
};

const storeTokens = (current, tokens) => {
  const now = Date.now();
  saveState({
    ...current,
    refresh_token: tokens.refresh_token ?? current.refresh_token,
    scope: tokens.scope ?? scope,
    obtained_at: new Date(now).toISOString(),
    access_expires_at: tokens.expires_in
      ? new Date(now + tokens.expires_in * 1000).toISOString()
      : undefined,
  });
  writeToken(tokens.access_token);
  console.log(
    `Access token written to ${envFile} (scope: ${tokens.scope ?? scope}; ` +
      `expires in: ${tokens.expires_in ?? "unknown"} s; ` +
      `refresh token: ${tokens.refresh_token ? "received" : "not returned"}).`,
  );
};

const register = async (server) => {
  const response = await fetch(server.registration_endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      // Names containing "SnapTrade" are rejected as impersonation.
      client_name: "Malm agent-experience-evals",
      grant_types: [
        "urn:ietf:params:oauth:grant-type:device_code",
        "refresh_token",
      ],
      // The server defaults response_types to ["code"] and then rejects a
      // device-code client, so it must be empty.
      response_types: [],
      redirect_uris: [],
      token_endpoint_auth_method: "none",
      scope,
    }),
  });
  if (!response.ok) throw await oauthError(response, "Client registration");
  const client = await response.json();
  console.log("Registered a public OAuth client for this evaluation.");
  return client.client_id;
};

const sleep = (seconds) =>
  new Promise((done) => setTimeout(done, seconds * 1000));

const login = async () => {
  const server = await metadata();
  const current = loadState();
  const clientId = current.client_id ?? (await register(server));
  saveState({ ...current, client_id: clientId });

  let started = await postForm(server.device_authorization_endpoint, {
    client_id: clientId,
    scope,
    resource,
  });
  let resourceSent = true;
  if (started.status === 400) {
    // Retry without the resource indicator if the server rejects it here.
    const error = await oauthError(started, "Device authorization");
    console.log(`${error.message}. Retrying without the resource parameter.`);
    started = await postForm(server.device_authorization_endpoint, {
      client_id: clientId,
      scope,
    });
    resourceSent = false;
  }
  if (!started.ok) throw await oauthError(started, "Device authorization");
  const device = await started.json();
  console.log(
    `\nOpen ${device.verification_uri_complete ?? device.verification_uri}` +
      `\nand approve the request (code: ${device.user_code}).\n`,
  );

  let interval = device.interval ?? 5;
  const deadline = Date.now() + (device.expires_in ?? 600) * 1000;
  while (Date.now() < deadline) {
    await sleep(interval);
    const response = await postForm(server.token_endpoint, {
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      device_code: device.device_code,
      client_id: clientId,
      ...(resourceSent ? { resource } : {}),
    });
    if (response.ok) {
      storeTokens({ ...current, client_id: clientId }, await response.json());
      return check();
    }
    const body = await response.json().catch(() => ({}));
    if (body.error === "authorization_pending") continue;
    if (body.error === "slow_down") {
      interval += 5;
      continue;
    }
    throw new Error(
      `Token request failed with HTTP ${response.status}: ${[body.error, body.error_description].filter(Boolean).join(": ")}`,
    );
  }
  throw new Error("The device code expired before approval. Run login again.");
};

const refresh = async () => {
  const current = loadState();
  if (!current.client_id || !current.refresh_token)
    throw new Error("No saved refresh token. Run login first.");
  const server = await metadata();
  const response = await postForm(server.token_endpoint, {
    grant_type: "refresh_token",
    refresh_token: current.refresh_token,
    client_id: current.client_id,
    resource,
  });
  if (!response.ok) throw await oauthError(response, "Refresh");
  storeTokens(current, await response.json());
  return check();
};

const rpc = async (token, session, id, method, params) => {
  const response = await fetch(resource, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-06-18",
      ...(session ? { "mcp-session-id": session } : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      ...(id ? { id } : {}),
      method,
      params,
    }),
  });
  const text = await response.text();
  const payload = text.startsWith("{")
    ? text
    : text
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5))
        .at(-1);
  return {
    status: response.status,
    session: response.headers.get("mcp-session-id") ?? session,
    body: payload ? JSON.parse(payload) : undefined,
  };
};

const check = async () => {
  const token = readToken();
  if (!token) throw new Error(`No SNAPTRADE_MCP_TOKEN in ${envFile}.`);
  const init = await rpc(token, undefined, 1, "initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "agent-experience-evals-check", version: "0" },
  });
  if (init.status !== 200)
    throw new Error(`Server rejected the token: HTTP ${init.status}.`);
  await rpc(token, init.session, undefined, "notifications/initialized");
  const tools = await rpc(token, init.session, 2, "tools/list", {});
  const names = tools.body?.result?.tools?.map((tool) => tool.name) ?? [];
  console.log(
    `Token accepted by ${resource} (server: ${init.body?.result?.serverInfo?.name ?? "unknown"}).\n` +
      `Tools (${names.length}): ${names.join(", ")}`,
  );
};

const status = () => {
  const current = loadState();
  console.log(
    JSON.stringify(
      {
        client_registered: Boolean(current.client_id),
        refresh_token_saved: Boolean(current.refresh_token),
        obtained_at: current.obtained_at ?? null,
        access_expires_at: current.access_expires_at ?? null,
        env_has_token: Boolean(readToken()),
      },
      null,
      2,
    ),
  );
};

await { login, refresh, check, status }[command]();
