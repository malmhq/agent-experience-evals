/**
 * Canonical FOUND-62 trial keys.
 *
 * The local workload input (workload/eval.json) is three scenarios, one coding
 * agent and two repetitions. The controller rehearsal seeds and runs exactly
 * these keys so its serial execution matches the canonical enumeration.
 */
export const trialKeys = [
  'scenario-0-coding-agent-0-repeat-1',
  'scenario-0-coding-agent-0-repeat-2',
  'scenario-1-coding-agent-0-repeat-1',
  'scenario-1-coding-agent-0-repeat-2',
  'scenario-2-coding-agent-0-repeat-1',
  'scenario-2-coding-agent-0-repeat-2',
] as const;

export type TrialKey = (typeof trialKeys)[number];

/** Scenario index encoded in a canonical trial key, or undefined. */
export const scenarioIndex = (key: string): number | undefined => {
  const match = /^scenario-(\d+)-coding-agent-\d+-repeat-\d+$/u.exec(key);
  return match ? Number(match[1]) : undefined;
};
