import { z } from "zod";

const text = z.string().min(1);
const traceReferenceSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("available"), path: text }),
  z.object({ status: z.literal("unavailable") }),
]);

// File inventory only; Intermesh and landing own the complete artifact contracts.
export const reportManifestSchema = z.object({
  schema_version: z.literal("0.1.0"),
  evaluation_id: text,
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
