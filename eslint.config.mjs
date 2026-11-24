import eslint from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "node_modules/",
      "published/",
      ".local/",
      ".intermesh/evaluations/**/.env",
      ".intermesh/evaluations/found62-fixture-2026-11-23T205229Z/harness/**",
      ".intermesh/evaluations/found63-linear-tasks-2026-11-24T170000Z/harness/**",
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts"],
    languageOptions: { globals: globals.node },
  },
);
