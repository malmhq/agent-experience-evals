import { z } from "zod";

const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/u);
const timestampSchema = z.string().datetime();
const publicSummarySchema = z
  .object({
    pass_rate: z.number().nullable().optional(),
    passed: z.number().int().nonnegative().optional(),
    failed: z.number().int().nonnegative().optional(),
    unassessable: z.number().int().nonnegative().optional(),
    errors: z.number().int().nonnegative().optional(),
    not_graded: z.number().int().nonnegative().optional(),
    total: z.number().int().nonnegative(),
  })
  .strict();

const sourceSummarySchema = publicSummarySchema.passthrough();

const candidateSchema = z
  .object({
    kind: z.string().min(1),
    name: z.string().min(1).optional(),
    version: z.string().min(1).optional(),
    commit: z.string().min(1).optional(),
  })
  .strict();

const codingAgentSchema = z
  .object({
    coding_agent: z.string().min(1),
    model: z.string().min(1),
    summary: publicSummarySchema,
  })
  .strict();

const sourceCodingAgentSchema = codingAgentSchema
  .extend({ summary: sourceSummarySchema })
  .passthrough();

const trialSchema = z
  .object({
    trial: z
      .object({
        scenario_id: z.string().min(1),
        repetition: z.number().int().positive(),
        status: z.string().min(1),
      })
      .passthrough(),
    coding_agent: z
      .object({ coding_agent: z.string().min(1), model: z.string().min(1) })
      .passthrough(),
    result: z.string().min(1),
  })
  .passthrough();

const selectedRunSchema = z
  .object({
    run_id: z.string().min(1),
    status: z.string().min(1),
    created_at: timestampSchema,
    finished_at: timestampSchema.nullable(),
    interface: z.string().min(1),
    candidate: candidateSchema,
    summary: sourceSummarySchema,
    coding_agents: z.array(sourceCodingAgentSchema),
    trials: z.array(trialSchema),
  })
  .passthrough();

const resultsSchema = z
  .object({
    data: z
      .object({
        evaluation_id: z.string().min(1),
        runs: z.array(selectedRunSchema),
      })
      .passthrough(),
  })
  .passthrough();

export const publishedRunSchema = z
  .object({
    schema_version: z.literal("1.0.0"),
    evaluation_name: z.string().min(1),
    evaluation_id: z.string().min(1),
    run_id: z.string().min(1),
    status: z.string().min(1),
    created_at: timestampSchema,
    finished_at: timestampSchema.nullable(),
    published_at: timestampSchema,
    intermesh_version: z.string().min(1),
    config_sha256: sha256Schema,
    interface: z.string().min(1),
    candidate: candidateSchema,
    summary: publicSummarySchema,
    coding_agents: z.array(codingAgentSchema),
    trials: z.array(
      z
        .object({
          scenario_id: z.string().min(1),
          coding_agent: z.string().min(1),
          model: z.string().min(1),
          repetition: z.number().int().positive(),
          status: z.string().min(1),
          result: z.string().min(1),
        })
        .strict(),
    ),
  })
  .strict();

export type PublishedRun = z.infer<typeof publishedRunSchema>;

const projectPublicSummary = (summary: z.output<typeof sourceSummarySchema>) =>
  Object.fromEntries(
    Object.entries(
      publicSummarySchema.parse({
        pass_rate: summary.pass_rate,
        passed: summary.passed,
        failed: summary.failed,
        unassessable: summary.unassessable,
        errors: summary.errors,
        not_graded: summary.not_graded,
        total: summary.total,
      }),
    ).filter(([, value]) => value !== undefined),
  );

export const projectPublishedRun = (input: {
  evaluationName: string;
  configSha256: string;
  intermeshVersion: string;
  publishedAt: string;
  results: unknown;
}): PublishedRun => {
  const parsed = resultsSchema.parse(input.results);
  if (parsed.data.runs.length !== 1)
    throw new Error("Intermesh results must contain exactly one run.");
  const run = parsed.data.runs[0];
  if (!run) throw new Error("Intermesh results must contain exactly one run.");
  return publishedRunSchema.parse({
    schema_version: "1.0.0",
    evaluation_name: input.evaluationName,
    evaluation_id: parsed.data.evaluation_id,
    run_id: run.run_id,
    status: run.status,
    created_at: run.created_at,
    finished_at: run.finished_at,
    published_at: input.publishedAt,
    intermesh_version: input.intermeshVersion,
    config_sha256: input.configSha256,
    interface: run.interface,
    candidate: run.candidate,
    summary: projectPublicSummary(run.summary),
    coding_agents: run.coding_agents.map((codingAgent) => ({
      coding_agent: codingAgent.coding_agent,
      model: codingAgent.model,
      summary: projectPublicSummary(codingAgent.summary),
    })),
    trials: run.trials.map(({ trial, coding_agent, result }) => ({
      scenario_id: trial.scenario_id,
      coding_agent: coding_agent.coding_agent,
      model: coding_agent.model,
      repetition: trial.repetition,
      status: trial.status,
      result,
    })),
  });
};
