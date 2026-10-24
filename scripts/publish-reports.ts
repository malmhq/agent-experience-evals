import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

import {
  readComparisonArtifactFiles,
  readReportArtifactFiles,
  validateReportArtifacts,
} from "../src/report-artifacts.ts";
import { buildEvaluationCatalog } from "../src/build-evaluation-catalog.ts";
import { publishComparisonSnapshot } from "../src/publish-comparison-snapshot.ts";

const requiredEnvironment = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable ${name}.`);
  return value;
};

const bucket = requiredEnvironment("R2_REPORTS_BUCKET");
const prefix = requiredEnvironment("R2_REPORTS_PREFIX").replace(
  /^\/+|\/+$/g,
  "",
);
if (!prefix)
  throw new Error("R2_REPORTS_PREFIX must name a dedicated object prefix.");

const client = new S3Client({
  region: process.env.AWS_REGION?.trim() || "auto",
  endpoint: requiredEnvironment("AWS_ENDPOINT_URL"),
  forcePathStyle: process.env.R2_REPORTS_FORCE_PATH_STYLE === "true",
  credentials: {
    accessKeyId: requiredEnvironment("AWS_ACCESS_KEY_ID"),
    secretAccessKey: requiredEnvironment("AWS_SECRET_ACCESS_KEY"),
  },
});

const reportRoot = join(process.cwd(), "reports", "evaluations");
const reportCount = await validateReportArtifacts(reportRoot);
const comparisonRoot = join(process.cwd(), "reports", "comparisons");
const comparisonFiles = await readComparisonArtifactFiles(comparisonRoot);
const catalog = await buildEvaluationCatalog(reportRoot);
const catalogBytes = `${JSON.stringify(catalog, null, 2)}\n`;
await writeFile(join(reportRoot, "catalog.json"), catalogBytes);
const directories = await readdir(reportRoot, { withFileTypes: true }).catch(
  (error) => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  },
);

const expectedKeys = new Set<string>();
for (const directory of directories.filter((entry) => entry.isDirectory())) {
  const files = await readReportArtifactFiles(join(reportRoot, directory.name));
  for (let offset = 0; offset < files.length; offset += 8) {
    await Promise.all(
      files.slice(offset, offset + 8).map(async (filename) => {
        const filepath = join(reportRoot, directory.name, filename);
        const key = `${prefix}/${relative(reportRoot, filepath).split("\\").join("/")}`;
        expectedKeys.add(key);
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: await readFile(filepath),
            ContentType: filename.endsWith(".html")
              ? "text/html; charset=utf-8"
              : "application/json",
            CacheControl: "no-cache",
          }),
        );
      }),
    );
  }
  console.log(`Uploaded ${directory.name}: ${String(files.length)} artifacts.`);
}

for (const filename of comparisonFiles) {
  const body = await readFile(join(comparisonRoot, filename));
  if (filename.endsWith("/results.json")) {
    const snapshotKey = await publishComparisonSnapshot(
      (input) => client.send(new PutObjectCommand(input)),
      bucket,
      prefix,
      body,
    );
    console.log(`Retained comparison snapshot: ${snapshotKey}`);
  }
  const key = `${prefix}/comparisons/${filename}`;
  expectedKeys.add(key);
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: filename.endsWith(".html")
        ? "text/html; charset=utf-8"
        : filename.endsWith(".csv")
          ? "text/csv; charset=utf-8"
          : "application/json",
      CacheControl: "no-cache",
    }),
  );
}

const catalogKey = `${prefix}/catalog.json`;
expectedKeys.add(catalogKey);
await client.send(
  new PutObjectCommand({
    Bucket: bucket,
    Key: catalogKey,
    Body: catalogBytes,
    ContentType: "application/json",
    CacheControl: "public, max-age=60",
  }),
);

const remoteKeys: string[] = [];
let continuationToken: string | undefined;
do {
  const page = await client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: `${prefix}/`,
      ContinuationToken: continuationToken,
    }),
  );
  remoteKeys.push(
    ...(page.Contents ?? []).flatMap((object) =>
      object.Key ? [object.Key] : [],
    ),
  );
  continuationToken = page.NextContinuationToken;
} while (continuationToken);

const staleKeys = remoteKeys.filter((key) => !expectedKeys.has(key));
for (let offset = 0; offset < staleKeys.length; offset += 1000) {
  const result = await client.send(
    new DeleteObjectsCommand({
      Bucket: bucket,
      Delete: {
        Objects: staleKeys.slice(offset, offset + 1000).map((Key) => ({ Key })),
        Quiet: true,
      },
    }),
  );
  if (result.Errors?.length) {
    throw new Error(
      `Failed to remove ${String(result.Errors.length)} stale object(s) from the mirror.`,
    );
  }
}

console.log(
  `Published ${String(expectedKeys.size)} artifact(s) from ${String(reportCount)} evaluation report(s) and ${String(comparisonFiles.length)} comparison file(s) to s3://${bucket}/${prefix}/; removed ${String(staleKeys.length)} stale object(s).`,
);
await client.destroy();
