/**
 * FOUND-63 fixture allocation for the canonical six-trial matrix.
 *
 * This is the single table the CLI admission uses to bind an admitted trial to
 * its synthetic issue and title. It mirrors `fixture.json` in this revision:
 * both read repetitions share the read-only `MTEST-3`; each search trial keeps
 * its own synthetic issue; the two update trials get distinct writable issues
 * and distinct expected titles, and a retry keeps its trial's issue.
 *
 * Update trials seed the fake upstream from the existing rehearsal convention
 * `Baseline <issue_id>`, not the live FOUND-62 initial title recorded in
 * `fixture.json`; both converge on the FOUND-63 expected title.
 */
export type TrialAllocation = {
  issue_id: string;
  expected_title: string;
  upstream_initial_title: string;
  writable: boolean;
};

export const trialAllocations: Readonly<Record<string, TrialAllocation>> = {
  'scenario-0-coding-agent-0-repeat-1': {
    issue_id: 'MTEST-3',
    expected_title: '[TEST ONLY][FOUND-62] Exact read target',
    upstream_initial_title: '[TEST ONLY][FOUND-62] Exact read target',
    writable: false,
  },
  'scenario-0-coding-agent-0-repeat-2': {
    issue_id: 'MTEST-3',
    expected_title: '[TEST ONLY][FOUND-62] Exact read target',
    upstream_initial_title: '[TEST ONLY][FOUND-62] Exact read target',
    writable: false,
  },
  'scenario-1-coding-agent-0-repeat-1': {
    issue_id: 'found63-search-1',
    expected_title: 'Synthetic FOUND-63 search trial issue 1',
    upstream_initial_title: 'Synthetic FOUND-63 search trial issue 1',
    writable: false,
  },
  'scenario-1-coding-agent-0-repeat-2': {
    issue_id: 'found63-search-2',
    expected_title: 'Synthetic FOUND-63 search trial issue 2',
    upstream_initial_title: 'Synthetic FOUND-63 search trial issue 2',
    writable: false,
  },
  'scenario-2-coding-agent-0-repeat-1': {
    issue_id: 'MTEST-1',
    expected_title: '[TEST ONLY][FOUND-63] Updated target A',
    upstream_initial_title: 'Baseline MTEST-1',
    writable: true,
  },
  'scenario-2-coding-agent-0-repeat-2': {
    issue_id: 'MTEST-2',
    expected_title: '[TEST ONLY][FOUND-63] Updated target B',
    upstream_initial_title: 'Baseline MTEST-2',
    writable: true,
  },
};

export const allocationFor = (trialId: string): TrialAllocation => {
  const allocation = trialAllocations[trialId];
  if (!allocation) {
    throw new Error(`FOUND62_ALLOCATOR: ${trialId} has no FOUND-63 allocation.`);
  }
  return allocation;
};
