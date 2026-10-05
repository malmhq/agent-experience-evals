import { z } from "zod";

const text = z.string().min(1);
const traceReferenceSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("available"),
    path: text,
    sha256: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  }),
  z.object({ status: z.literal("unavailable") }),
]);

// File inventory only; Intermesh and landing own the complete artifact contracts.
export const reportManifestSchema = z.object({
  schema_version: z.literal("0.1.0"),
  evaluation_id: text,
  kind: z.literal("latest-combined-results").optional(),
  source_run_ids: z.array(text).optional(),
  report: z.literal("report.html"),
  run: z.object({
    run_id: text,
    subject: z.object({
      company: z.object({ id: text, name: text, logo_url: z.httpUrl() }),
      product: z.object({ id: text, name: text }),
    }),
    scenarios: z.array(z.object({ id: text, task: text })),
    trials: z.array(
      z.object({
        trial_id: text,
        scenario_id: text,
        source_run_id: text.optional(),
        source_trial_id: text.optional(),
        trace: traceReferenceSchema,
      }),
    ),
  }),
});

export const traceIdentitySchema = z.object({
  schema_version: z.literal("0.1.0"),
  evaluation_id: text,
  run_id: text,
  trial_id: text,
  scenario_id: text,
});
