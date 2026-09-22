import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import { publishedRunSchema } from "../src/published-run.ts";

const walk = async (directory: string): Promise<string[]> => {
  const entries = await readdir(directory, { withFileTypes: true }).catch(
    () => [],
  );
  const paths = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory()
        ? walk(path)
        : entry.isFile() && entry.name === "summary.json"
          ? [path]
          : [];
    }),
  );
  return paths.flat();
};

const root = join(process.cwd(), "published", "v1");
const files = await walk(root);
for (const path of files)
  publishedRunSchema.parse(JSON.parse(await readFile(path, "utf8")) as unknown);
console.log(`Validated ${String(files.length)} published run summary file(s).`);
