/* global console, process */
import { randomBytes } from "node:crypto";
import {
  chmodSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scripts = dirname(fileURLToPath(import.meta.url));
const directory = dirname(scripts);
const repository = resolve(directory, "../../..");
const evaluation = directory.split(/[\\/]/).at(-1);
const state = join(homedir(), ".local/share/agent-experience-evals/sure-mcp");
const envFile = join(state, "runtime.env");
const snapshot = join(state, "baseline.dump");
const command = process.argv[2];
const commands = [
  "setup",
  "up",
  "seed",
  "check",
  "reset",
  "status",
  "stop",
  "destroy",
  "inter",
];
if (!commands.includes(command)) {
  console.log(
    `Usage: node ${fileURLToPath(import.meta.url)} ${commands.join("|")}\nDestroy requires --yes. Inter forwards arguments to the pinned repo CLI.`,
  );
  process.exit(command ? 1 : 0);
}
if (command === "destroy" && process.argv[3] !== "--yes") {
  throw new Error(
    "Destroy deletes only the sure-mcp-eval stack volumes and local baseline. Repeat with destroy --yes.",
  );
}
mkdirSync(state, { recursive: true, mode: 0o700 });
chmodSync(state, 0o700);
if (!existsSync(envFile)) {
  if (!["setup", "up"].includes(command))
    throw new Error("Start with local.mjs setup.");
  writeFileSync(
    envFile,
    [
      `SURE_SECRET_KEY_BASE=${randomBytes(64).toString("hex")}`,
      `SURE_DB_PASSWORD=${randomBytes(32).toString("hex")}`,
      `SURE_MCP_TOKEN=${randomBytes(32).toString("hex")}`,
      "",
    ].join("\n"),
    { mode: 0o600, flag: "wx" },
  );
}
chmodSync(envFile, 0o600);
const privateEnv = Object.fromEntries(
  readFileSync(envFile, "utf8")
    .trim()
    .split("\n")
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1)];
    }),
);
for (const key of [
  "SURE_SECRET_KEY_BASE",
  "SURE_DB_PASSWORD",
  "SURE_MCP_TOKEN",
]) {
  if (!privateEnv[key])
    throw new Error(`Missing ${key} in the private runtime file.`);
}
// Sure encrypts provider settings. Generate local keys once and preserve them.
const encryptionKeys = [
  "ACTIVE_RECORD_ENCRYPTION_PRIMARY_KEY",
  "ACTIVE_RECORD_ENCRYPTION_DETERMINISTIC_KEY",
  "ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT",
];
let addedEncryptionKeys = false;
for (const key of encryptionKeys) {
  if (!privateEnv[key]) {
    privateEnv[key] = randomBytes(32).toString("hex");
    addedEncryptionKeys = true;
  }
}
if (addedEncryptionKeys) {
  writeFileSync(
    envFile,
    Object.entries(privateEnv)
      .map(([key, value]) => `${key}=${value}`)
      .join("\n") + "\n",
    { mode: 0o600 },
  );
}
const env = { ...process.env, ...privateEnv, COMPOSE_PROGRESS: "plain" };
function compose(args, options = {}) {
  const result = spawnSync(
    "docker",
    [
      "compose",
      "--env-file",
      envFile,
      "-f",
      join(directory, "compose.yaml"),
      ...args,
    ],
    { env, cwd: repository, stdio: "inherit", ...options },
  );
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(
      `Docker Compose failed (exit ${result.status}). Check Docker is running and local.mjs status.`,
    );
  return result;
}
function up() {
  compose(["up", "-d", "--wait", "--wait-timeout", "300"]);
}
function rails(file, extraEnv = []) {
  return compose(
    ["exec", "-T", ...extraEnv, "web", "./bin/rails", "runner", "-"],
    {
      input: readFileSync(join(scripts, file)),
      stdio: ["pipe", "pipe", "inherit"],
      encoding: "utf8",
      maxBuffer: 4 * 1024 * 1024,
    },
  ).stdout;
}
function check() {
  console.log(rails("check.rb"));
}
function seed() {
  // A seed rerun never replaces the original baseline with possibly mutated data.
  const output = rails(
    "seed.rb",
    existsSync(snapshot) ? ["-e", "SURE_BASELINE_EXISTS=1"] : [],
  );
  console.log(output);
  if (!output.includes("SURE_FIXTURE_CREATED")) {
    if (!existsSync(snapshot))
      throw new Error(
        "Fixture exists without a baseline snapshot. Recreate this disposable stack with destroy --yes then setup.",
      );
    return;
  }
  check();
  const temporary = `${snapshot}.tmp`;
  const fd = openSync(temporary, "w", 0o600);
  try {
    compose(
      [
        "exec",
        "-T",
        "db",
        "pg_dump",
        "-U",
        "sure_eval",
        "-d",
        "sure_eval",
        "-Fc",
      ],
      { stdio: ["ignore", fd, "inherit"] },
    );
  } finally {
    closeSync(fd);
  }
  renameSync(temporary, snapshot);
  console.log("Saved private baseline snapshot.");
}
if (command === "setup") {
  up();
  seed();
  check();
  console.log(
    "Sure is ready at http://localhost:3040. See README.md for the synthetic demo login and eval scope.",
  );
} else if (command === "up") {
  up();
} else if (command === "seed") {
  seed();
} else if (command === "check") {
  check();
} else if (command === "status") {
  compose(["ps"]);
} else if (command === "stop") {
  compose(["stop"]);
} else if (command === "destroy") {
  compose(["down", "--volumes", "--remove-orphans"]);
  rmSync(snapshot, { force: true });
  rmSync(`${snapshot}.tmp`, { force: true });
  console.log(
    "Removed this disposable stack and baseline. Private credentials are retained for setup.",
  );
} else if (command === "reset") {
  if (!existsSync(snapshot))
    throw new Error("Setup first to create a baseline snapshot.");
  // Check that the archive is readable before stopping the web service.
  const fd = openSync(snapshot, "r");
  try {
    compose(["exec", "-T", "db", "pg_restore", "--list"], {
      stdio: [fd, "ignore", "inherit"],
    });
  } finally {
    closeSync(fd);
  }
  compose(["stop", "web"]);
  compose([
    "exec",
    "-T",
    "db",
    "dropdb",
    "-U",
    "sure_eval",
    "--force",
    "--if-exists",
    "sure_eval",
  ]);
  compose(["exec", "-T", "db", "createdb", "-U", "sure_eval", "sure_eval"]);
  const restoreFd = openSync(snapshot, "r");
  try {
    compose(
      [
        "exec",
        "-T",
        "db",
        "pg_restore",
        "-U",
        "sure_eval",
        "-d",
        "sure_eval",
        "--exit-on-error",
      ],
      { stdio: [restoreFd, "inherit", "inherit"] },
    );
  } finally {
    closeSync(restoreFd);
  }
  // pg_dump does not preserve planner statistics; reports need them after restore.
  compose([
    "exec",
    "-T",
    "db",
    "psql",
    "-U",
    "sure_eval",
    "-d",
    "sure_eval",
    "-v",
    "ON_ERROR_STOP=1",
    "-c",
    "ANALYZE",
  ]);
  compose(["exec", "-T", "redis", "redis-cli", "-n", "1", "FLUSHDB"]);
  up();
  check();
  console.log(
    "Restored the synthetic baseline. Stop evaluation runs before resetting.",
  );
} else if (command === "inter") {
  const args = process.argv.slice(3);
  if (!args.length)
    throw new Error(
      `Example: local.mjs inter eval setup ${evaluation} --check-only`,
    );
  // Explicit opt-in for the locally rebuilt CLI used in subscription comparisons.
  const entrypoint = process.env.SURE_INTER_CLI_ENTRYPOINT;
  if (entrypoint && (!isAbsolute(entrypoint) || !existsSync(entrypoint)))
    throw new Error(
      "SURE_INTER_CLI_ENTRYPOINT must name an existing absolute CLI entrypoint.",
    );
  const result = spawnSync(
    entrypoint ? process.execPath : "pnpm",
    entrypoint
      ? [entrypoint, "--project-dir", repository, ...args]
      : ["exec", "inter", "--project-dir", repository, ...args],
    { cwd: repository, env, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
