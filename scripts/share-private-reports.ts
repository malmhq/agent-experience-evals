import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { parseArgs, promisify } from "node:util";

import {
  evaluationRoot,
  listEvaluationNames,
} from "../src/evaluation-directories.ts";
import { readReportArtifactFiles } from "../src/report-artifacts.ts";

// Shares exported run reports under an unlisted prefix of the reports bucket.
// The public catalog and the GitHub Actions mirror only cover the public
// prefix, so nothing uploaded here appears on malmhq.com/evaluations.
// Dry run by default; pass --upload to send the files.
const PRIVATE_PREFIX = "private-evaluations";
const run = promisify(execFile);

const { values } = parseArgs({
  options: {
    slug: { type: "string" },
    title: { type: "string" },
    report: { type: "string", multiple: true },
    "base-url": { type: "string", default: "https://reports.malmhq.com" },
    // Environment variable names whose values may appear in shared files,
    // for example an identifier the CLI always prints.
    "allow-env": { type: "string", multiple: true, default: [] },
    upload: { type: "boolean", default: false },
  },
});
const allowedEnvironment = new Set(values["allow-env"]);
const usage =
  "Usage: tsx scripts/share-private-reports.ts --slug <name> --title <text> --report <label>=<run-id> [--report ...] [--allow-env <NAME>] [--upload]";
if (!values.slug || !values.title || !values.report?.length)
  throw new Error(usage);
const slug = values.slug;
if (!/^[a-z0-9][a-z0-9-]*$/.test(slug))
  throw new Error("--slug must use lowercase letters, digits and hyphens.");
const reports = values.report.map((spec) => {
  const [label, runId] = spec.split("=");
  if (!label || !runId || !/^[a-z0-9-]+$/.test(label))
    throw new Error(`Invalid --report "${spec}". ${usage}`);
  return { label, runId };
});

const repositoryRoot = process.cwd();
const workDirectory = await mkdtemp(join(tmpdir(), "private-reports-"));

interface Bundle {
  label: string;
  runId: string;
  evaluationId: string;
  directory: string;
  files: string[];
  passed: number;
  total: number;
}

const readEnvironmentFile = async (
  path: string,
): Promise<Map<string, string>> => {
  const entries = new Map<string, string>();
  const text = await readFile(path, "utf8").catch(() => "");
  for (const line of text.split("\n")) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(
      line,
    );
    if (!match?.[1] || match[2] === undefined) continue;
    entries.set(match[1], match[2].trim().replace(/^(['"])(.*)\1$/, "$2"));
  }
  return entries;
};

// Secret values come from the evaluation's own .env so exact matches are
// caught; only variable names are ever printed.
const secretValuesFor = async (
  evaluationId: string,
): Promise<Map<string, string>> => {
  const secrets = new Map<string, string>();
  for (const name of await listEvaluationNames(repositoryRoot)) {
    const directory = join(evaluationRoot(repositoryRoot), name);
    const config = await readFile(join(directory, "eval.json"), "utf8").catch(
      () => "",
    );
    if (!config.includes(`"evaluation_id": "${evaluationId}"`)) continue;
    for (const [key, value] of await readEnvironmentFile(
      join(directory, ".env"),
    ))
      if (value.length >= 8 && !allowedEnvironment.has(key))
        secrets.set(key, value);
  }
  return secrets;
};

const secretPatterns: [string, RegExp][] = [
  ["Anthropic key", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["OpenAI-style key", /\bsk-[A-Za-z0-9_-]{32,}/],
  [
    "JSON web token",
    /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  ],
  ["consumerKey field", /consumerKey\\?"\s*:\s*\\?"[^"\\]{8,}/],
  ["userSecret field", /userSecret\\?"\s*:\s*\\?"[^"\\]{8,}/],
  ["personal path", /\/Users\/[A-Za-z0-9._-]+\//],
];

const listFiles = async (directory: string): Promise<string[]> => {
  const entries = await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(directory, join(entry.parentPath, entry.name))
        .split("\\")
        .join("/"),
    )
    .toSorted();
};

const bundles: Bundle[] = [];
const findings: string[] = [];
try {
  for (const { label, runId } of reports) {
    const target = join(workDirectory, label);
    await run(
      "pnpm",
      [
        "exec",
        "inter",
        "--json",
        "eval",
        "results",
        "--run",
        runId,
        "--export",
        target,
      ],
      { cwd: repositoryRoot, maxBuffer: 64 * 1024 * 1024 },
    );
    const directory = join(target, runId);
    const results = JSON.parse(
      await readFile(join(directory, "results.json"), "utf8"),
    ) as {
      evaluation_id: string;
      run: { summary: { passed: number; total: number } };
    };
    const declared = new Set(await readReportArtifactFiles(directory));
    const files = await listFiles(directory);
    const undeclared = files.filter((file) => !declared.has(file));
    if (undeclared.length)
      throw new Error(
        `${label}: export contains undeclared files: ${undeclared.join(", ")}`,
      );
    const secrets = await secretValuesFor(results.evaluation_id);
    for (const file of files) {
      const text = await readFile(join(directory, file), "utf8");
      for (const [name, value] of secrets)
        if (text.includes(value))
          findings.push(`${label}/${file}: value of ${name}`);
      for (const [name, pattern] of secretPatterns)
        if (pattern.test(text)) findings.push(`${label}/${file}: ${name}`);
    }
    bundles.push({
      label,
      runId,
      evaluationId: results.evaluation_id,
      directory,
      files,
      passed: results.run.summary.passed,
      total: results.run.summary.total,
    });
    console.log(
      `${label}: ${runId} (${results.evaluation_id}), ${String(files.length)} files, ${String(results.run.summary.passed)}/${String(results.run.summary.total)} passed, ${String(secrets.size)} secret value(s) checked.`,
    );
  }

  if (findings.length) {
    console.error(
      `Blocked: ${String(findings.length)} possible secret(s) or private path(s). Do not share these runs; fix the setup and create a new run.`,
    );
    for (const finding of findings) console.error(`  ${finding}`);
    process.exitCode = 1;
  } else {
    const index = renderIndex(values.title, bundles);
    const keyPrefix = `${PRIVATE_PREFIX}/${slug}`;
    const objects = [
      { key: `${keyPrefix}/index.html`, body: Buffer.from(index) as Buffer },
      ...(await Promise.all(
        bundles.flatMap((bundle) =>
          bundle.files.map(async (file) => ({
            key: `${keyPrefix}/${bundle.label}/${file}`,
            body: await readFile(join(bundle.directory, file)),
          })),
        ),
      )),
    ];
    const url = `${values["base-url"].replace(/\/+$/, "")}/${keyPrefix}/index.html`;
    if (!values.upload) {
      console.log(
        `Dry run: ${String(objects.length)} object(s) would be uploaded under ${keyPrefix}/. Shared link: ${url}. Pass --upload to send them.`,
      );
    } else {
      await upload(objects);
      console.log(
        `Uploaded ${String(objects.length)} object(s) under ${keyPrefix}/.\nShared link (unlisted): ${url}`,
      );
    }
  }
} finally {
  await rm(workDirectory, { recursive: true, force: true });
}

async function upload(objects: { key: string; body: Buffer }[]): Promise<void> {
  const requiredEnvironment = (name: string): string => {
    const value = process.env[name]?.trim();
    if (!value)
      throw new Error(`Missing required environment variable ${name}.`);
    return value;
  };
  const publicPrefix = process.env.R2_REPORTS_PREFIX?.trim().replace(
    /^\/+|\/+$/g,
    "",
  );
  if (publicPrefix === PRIVATE_PREFIX)
    throw new Error("The private prefix must differ from R2_REPORTS_PREFIX.");
  const bucket = requiredEnvironment("R2_REPORTS_BUCKET");
  const client = new S3Client({
    region: process.env.AWS_REGION?.trim() || "auto",
    endpoint: requiredEnvironment("AWS_ENDPOINT_URL"),
    credentials: {
      accessKeyId: requiredEnvironment("AWS_ACCESS_KEY_ID"),
      secretAccessKey: requiredEnvironment("AWS_SECRET_ACCESS_KEY"),
    },
  });
  try {
    for (const { key, body } of objects)
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: key.endsWith(".html")
            ? "text/html; charset=utf-8"
            : "application/json",
          CacheControl: "no-store",
        }),
      );
  } finally {
    client.destroy();
  }
}

function renderIndex(title: string, items: Bundle[]): string {
  const escape = (text: string): string =>
    text.replace(
      /[&<>"]/g,
      (character) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[
          character
        ] ?? character,
    );
  const rows = items
    .map(
      (item) => `      <li>
        <a href="${item.label}/report.html">${escape(item.label)}</a>
        <span class="mono">${String(item.passed)}/${String(item.total)} runs passed</span>
        <span class="muted mono">${escape(item.runId)}</span>
      </li>`,
    )
    .join("\n");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>${escape(title)}</title>
    <style>
      :root { --bg: #faf9f6; --ink: #292929; --muted: #5d5d5d; --line: #e2dfd7; --accent: #a1d0f9; }
      body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.5 Manrope, system-ui, sans-serif; }
      main { max-width: 720px; margin: 0 auto; padding: 64px 24px; }
      h1 { font-size: 32px; line-height: 1.2; font-weight: 600; margin: 0 0 12px; }
      p { color: var(--muted); margin: 0 0 32px; }
      ul { list-style: none; padding: 0; margin: 0; }
      li { display: grid; grid-template-columns: 1fr auto; gap: 4px 16px; padding: 16px 0; border-top: 1px solid var(--line); }
      a { color: var(--ink); font-weight: 600; text-decoration-color: var(--accent); text-decoration-thickness: 3px; }
      .mono { font-family: "Geist Mono", ui-monospace, monospace; font-size: 13px; }
      .muted { color: var(--muted); grid-column: 1 / -1; }
    </style>
  </head>
  <body>
    <main>
      <h1>${escape(title)}</h1>
      <p>Full run reports with every trial and trace. Task requirements reflect our assumptions about each case and can be redesigned to point at specific issues.</p>
      <ul>
${rows}
      </ul>
    </main>
  </body>
</html>
`;
}
