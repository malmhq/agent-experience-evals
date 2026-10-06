import { z } from "zod";
import { reportManifestSchema } from "./report-artifacts.schema.ts";

const text = z.string().min(1);
const count = z.number().int().nonnegative();
const percentage = z.number().min(0).max(100).nullable();

export const catalogReportSchema = z.object({
  key: z
    .string()
    .regex(/^evaluations\/[A-Za-z0-9][A-Za-z0-9._-]*\/results\.json$/),
  results: z.object({
    evaluation_id: text,
    run: z.object({
      run_id: text,
      company: reportManifestSchema.shape.run.shape.company,
      status: z.enum(["running", "completed", "failed", "cancelled"]),
      created_at: z.iso.datetime(),
      finished_at: z.iso.datetime().nullable(),
      interface: z.enum(["cli", "mcp"]),
      candidate: z.object({
        kind: z.enum(["cli", "mcp-stdio", "mcp-http"]),
        name: text,
        version: text.optional(),
        commit: text.optional(),
      }),
      summary: z.object({
        passed: count,
        failed: count,
        unassessable: count,
        errors: count,
        not_graded: count,
        total: count,
        assessed: count,
        pass_rate: percentage,
        coverage: percentage,
      }),
    }),
  }),
});

export const evaluationCatalogSchema = z
  .object({
    schema_version: z.literal("1.0.0"),
    reports: z.array(catalogReportSchema),
  })
  .refine(
    ({ reports }) =>
      new Set(reports.map(({ results }) => results.run.run_id)).size ===
      reports.length,
    "Catalog run identities must be unique.",
  );
