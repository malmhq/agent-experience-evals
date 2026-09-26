import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const requiredFiles = ["results.html", "results.json"] as const;

export const validateReportArtifacts = async (
  root: string,
): Promise<number> => {
  const entries = await readdir(root, { withFileTypes: true }).catch(
    (error) => {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    },
  );
  const reportDirectories = entries.filter((entry) => entry.isDirectory());

  await Promise.all(
    reportDirectories.map(async (entry) => {
      const directory = join(root, entry.name);
      const artifacts = await Promise.all(
        requiredFiles.map(async (file) => ({
          file,
          content: await readFile(join(directory, file), "utf8"),
        })),
      );
      const results = artifacts.find(({ file }) => file === "results.json");
      if (!results) throw new Error(`Missing results.json in ${directory}.`);
      const parsed = JSON.parse(results.content) as {
        run?: { run_id?: unknown };
      };
      if (typeof parsed.run?.run_id !== "string")
        throw new Error(
          `results.json in ${directory} is not an Intermesh result.`,
        );
    }),
  );

  return reportDirectories.length;
};
