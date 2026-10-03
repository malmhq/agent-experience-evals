import { z } from "zod";

const text = z.string().min(1);
const traceReferenceSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("available"), path: text }),
  z.object({ status: z.literal("unavailable") }),
]);

// File inventory only; consumers own the complete result and trace contracts.
export const reportManifestSchema = z.discriminatedUnion("schema_version", [
  z.object({
    schema_version: z.literal("1.0.0"),
    run: z.object({ run_id: text }),
  }),
  z.object({
    schema_version: z.literal("0.1.0"),
    evaluation_id: text,
    report: z.literal("report.html"),
    run: z.object({
      run_id: text,
      trials: z
        .array(
          z.object({
            trial_id: text,
            scenario_id: text,
            trace: traceReferenceSchema,
          }),
        )
        .min(1),
    }),
  }),
]);

export const traceIdentitySchema = z.object({
  evaluation_id: text,
  run_id: text,
  trial_id: text,
  scenario_id: text,
});
