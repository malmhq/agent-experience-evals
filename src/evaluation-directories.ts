import { readdir } from "node:fs/promises";
import { join } from "node:path";

export const evaluationRoot = (repositoryRoot: string): string =>
  join(repositoryRoot, ".intermesh", "evaluations");

export const listEvaluationNames = async (
  repositoryRoot: string,
): Promise<string[]> => {
  const entries = await readdir(evaluationRoot(repositoryRoot), {
    withFileTypes: true,
  });
  return entries
    .filter((entry) => entry.isDirectory() && entry.name !== "work")
    .map((entry) => entry.name)
    .toSorted((left, right) => left.localeCompare(right));
};
