import { spawn } from "node:child_process";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { fileURLToPath, URL } from "node:url";
import process from "node:process";
import console from "node:console";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const execute = process.argv.includes("--execute");
const cli = "/Users/ducngo/.nvm/versions/node/v22.23.2/bin/inter";
const providers = [
  {
    provider: "scrapecreators",
    name: "scrapecreators-social-research-2026-10-05T133928000Z",
    run_id: "eval-2026-10-06T210248368-0eec4e32",
    scenarios: [
      "micron-ai-cycle",
      "nebius-growth-financing",
      "spacex-investor-access",
      "marvell-ai-growth",
      "cerebras-nvidia-challenger",
      "jobs-layoffs-financial-stress",
      "alexandr-wang-meta",
      "video-motion-model-comparison",
      "saas-native-vs-own-agents",
      "jev-system-one-decisions",
    ],
  },
  {
    provider: "socialcrawl",
    name: "socialcrawl-social-research-2026-10-05T133928000Z",
    run_id: "eval-2026-10-06T221842467-d8176689",
    scenarios: [
      "micron-ai-cycle",
      "nebius-growth-financing",
      "spacex-investor-access",
      "marvell-ai-growth",
      "cerebras-nvidia-challenger",
      "jobs-layoffs-financial-stress",
      "alexandr-wang-meta",
      "video-motion-model-comparison",
      "saas-native-vs-own-agents",
      "jev-system-one-decisions",
    ],
  },
  {
    provider: "socialfetch",
    name: "socialfetch-social-research-2026-10-05T133928000Z",
    run_id: "eval-2026-10-06T221842467-89c1dbc1",
    scenarios: [
      "micron-ai-cycle",
      "nebius-growth-financing",
      "spacex-investor-access",
      "marvell-ai-growth",
      "cerebras-nvidia-challenger",
      "jobs-layoffs-financial-stress",
      "alexandr-wang-meta",
      "video-motion-model-comparison",
      "saas-native-vs-own-agents",
      "jev-system-one-decisions",
    ],
  },
  {
    provider: "sociavault",
    name: "sociavault-social-research-2026-10-05T133928000Z",
    run_id: "eval-2026-10-06T221842475-ff143333",
    scenarios: [
      "micron-ai-cycle",
      "nebius-growth-financing",
      "spacex-investor-access",
      "marvell-ai-growth",
      "cerebras-nvidia-challenger",
      "jobs-layoffs-financial-stress",
      "alexandr-wang-meta",
      "video-motion-model-comparison",
      "saas-native-vs-own-agents",
      "jev-system-one-decisions",
    ],
  },
];
const output =
  process.env.SOCIAL_APPEND_LOG_DIR || "/tmp/social-append-2026-10-07";
await mkdir(output, { recursive: true, mode: 0o700 });
await Promise.all(
  providers.map(async (provider) => {
    const env = {
      ...parseEnv(
        await readFile(
          join(root, ".intermesh/evaluations", provider.name, ".env"),
          "utf8",
        ),
      ),
      ...process.env,
    };
    const args = [
      "proxy",
      cli,
      "--project-dir",
      root,
      "--json",
      ...(execute ? [] : ["--dry-run"]),
      "eval",
      "run",
      provider.name,
      "--run",
      provider.run_id,
      "--append",
      ...provider.scenarios.flatMap((id) => ["--scenario", id]),
      "--repetitions",
      "1",
      ...(execute ? ["--yes"] : []),
    ];
    const child = spawn("rtk", args, {
      cwd: root,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "",
      stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    const code = await new Promise((resolve, reject) => {
      child.on("error", reject);
      child.on("close", resolve);
    });
    await writeFile(join(output, provider.provider + ".json"), stdout, {
      mode: 0o600,
    });
    await writeFile(join(output, provider.provider + ".stderr"), stderr, {
      mode: 0o600,
    });
    const result = JSON.parse(stdout);
    console.log(
      JSON.stringify({
        provider: provider.provider,
        exit_code: code,
        ok: result.ok,
        additional_attempts: result.data?.additional_attempts,
        missing_credentials: result.data?.credentials?.variables
          .filter((v) => !v.available)
          .map((v) => v.name),
        error: result.error?.code,
      }),
    );
    if (code !== 0 || !result.ok) process.exitCode = 1;
  }),
);
