# Social research suite: run incidents

Monitoring records execution and assessment issues separately. Shared Codex login waits are expected. Individual MCP errors require trace review before attributing a provider defect.

## Initial monitoring snapshot

Captured 2026-10-06T22:21:34.495839+00:00 UTC.

- scrapecreators: running; {'completed': 19, 'running': 1, 'queued': 1}. Run `eval-2026-10-06T210248368-0eec4e32`.
- sociavault: running; {'running': 3, 'queued': 18}. Run `eval-2026-10-06T221842475-ff143333`.
- socialfetch: running; {'running': 3, 'queued': 18}. Run `eval-2026-10-06T221842467-89c1dbc1`.
- socialcrawl: running; {'running': 3, 'queued': 18}. Run `eval-2026-10-06T221842467-d8176689`.

No trial execution failures or grading errors were recorded in this snapshot. This does not rule out recoverable MCP errors inside active trials.

## DeepSeek model-request rejection: Social Fetch

- Observed: 7 October 2026, 01:31 EEST; model error timestamp 6 October 2026, 22:25:46 UTC.
- Run: `eval-2026-10-06T221842467-89c1dbc1`.
- Trial: `scenario-1-coding-agent-2-repeat-1`, celebrity-tour-backlash, OpenCode / DeepSeek V4 Pro.
- Execution: failed in the task step; Harbor reports `UnknownApiError`.
- Confirmed origin: model provider. The native OpenCode log records an HTTP 400 from `https://api.deepseek.com/chat/completions`, message `Content Exists Risk`, `invalid_request_error`, `isRetryable: false`.
- Interpretation: DeepSeek rejected a model request. This is not an insufficient-balance response and does not establish a Social Fetch service defect. The precise content that triggered rejection is not established by this check.
- Evidence: runtime `evidence/harbor/intermesh-evaluation/celebrity-tour-backlash__w6fo8Ky/steps/task/agent/opencode.txt` and its parent trial `result.json`.
- Action: preserve evidence; no retry or scope change authorized. Other provider/client trials continue.

Monitoring snapshot: 30 completed executions, 1 failed execution; all four runs remain active. No saved grading errors or other nested task exceptions were found in this check.

## Final completion check

Observed 2026-10-07T02:22:38Z UTC. All 84 trials are terminal: 83 completed execution and 1 failed execution. The parallel launcher finished with errors because of the previously recorded DeepSeek rejection. No additional saved task exceptions or grading-error exceptions were found.

| Provider       | Completed execution | Execution errors | Passed assessment | Failed assessment | Unassessable |
| -------------- | ------------------: | ---------------: | ----------------: | ----------------: | -----------: |
| ScrapeCreators |                  21 |                0 |                14 |                 7 |            0 |
| SociaVault     |                  21 |                0 |                13 |                 8 |            0 |
| Social Fetch   |                  20 |                1 |                 9 |                10 |            1 |
| SocialCrawl    |                  21 |                0 |                14 |                 7 |            0 |

Assessment outcomes include deterministic checks and agent self-reviews. Independent verification of quotes, citations and coverage remains pending. Assessment failures do not by themselves establish candidate-service defects.

### Social Fetch: invalid final debrief JSON

- Observed: final completion check above.
- Run: `eval-2026-10-06T221842467-89c1dbc1`.
- Trial: `scenario-3-coding-agent-1-repeat-1`, `bali-tourist-trap`, Claude.
- Execution completed; assessment is unassessable.
- All six expectation reviews explain: "The final debrief response is not valid JSON. The original response is retained."
- Cause classification: assessment/debrief format failure, not a confirmed Social Fetch service defect. No grading-error exception was saved; the report records this as an unassessable outcome.
- Evidence: the run's `results/results.json`, exact trial ID above, and retained debrief evidence.
- Action: preserve results and original response; no rerun or relabeling performed.

Monitoring is paused following completion. No paid trials were launched or rerun by monitoring.

## Authorized execution-error retry completed

- Retry completed 2026-10-07T08:17:09Z UTC; report regenerated at 08:17:12Z UTC.
- Social Fetch run `eval-2026-10-06T221842467-89c1dbc1`, trial `scenario-1-coding-agent-2-repeat-1` (`celebrity-tour-backlash`, OpenCode / DeepSeek V4 Pro).
- Execution completed and recorded verdict passed. Four deterministic checks and six agent self-reviews passed; 14 confirmed interface calls. No finalization or grading errors.
- Same saved setup and model; only the authorized execution-error trial was replaced. The previous model rejection is historical and no longer an error in retained outcomes.
- Current retained total: 84 completed executions, 0 execution errors; 51 passed assessments, 32 failed assessments, 1 unassessable. Social Fetch: 10 passed, 10 failed, 1 unassessable. Other providers unchanged.
- Claude's Bali debrief remains invalid JSON and unassessable. Independent source and citation verification remains pending. Monitoring remains paused.

## Authorized Claude CR7 retry completed

- Completed 2026-10-07T09:28:45Z UTC; HTML/JSON refreshed at 09:28:48Z UTC.
- Social Fetch run `eval-2026-10-06T221842467-89c1dbc1`, trial `scenario-2-coding-agent-1-repeat-1` (`cr7-portugal`, Claude Haiku 4.5, subscription, client 2.1.284).
- Same saved setup. Execution completed and recorded verdict passed; 10 confirmed interface calls within the configured 40-call budget. No finalization or grading errors.
- Saved task trace now contains direct Social Fetch tool invocations without Agent delegation. The previous tool-invocation barrier was not reproduced; its original cause remains undetermined.
- Agent still reports oversized Twitter responses and mixed-language results despite a Portuguese filter; these are separate interface-friction findings, not resolved by this retry.
- Retained Social Fetch outcomes: 11 passed, 9 failed, 1 unassessable, 0 execution errors. Entire suite: 52 passed, 31 failed, 1 unassessable, 0 execution errors; all 84 executions completed.
- Claude Bali invalid debrief JSON remains unresolved. Outcomes include self-reviews; independent verification remains pending. Monitoring remains paused.

## Ten-scenario append: monitoring resumed

- Checked: 2026-10-07T12:46:10.638970+00:00. Launcher: `/Users/ducngo/.intermesh/launchers/social-append-20261007T123910Z`.
- Scope: 120 new trials (scenario indexes 7–16), four providers in parallel, concurrency 3 per provider. Original 84 retained trials are outside this monitoring batch.
- Initial snapshot: all four runs running; each had three active additions and 27 queued. No terminal execution-error trial or saved exception file was found in this check.
- Monitoring reactivated every ten minutes; notify only for meaningful new issues, required action or completion. No reruns, scope changes or automatic stopping authorized.

### SocialCrawl / Codex: model-list authentication warning, execution continued

- Observed at the check above. Run: `eval-2026-10-06T221842467-d8176689`; trial: `scenario-7-coding-agent-0-repeat-1` (`micron-ai-cycle`).
- Evidence: the trial's `agent/codex.txt` contains two model-list refresh warnings: HTTP 401 Unauthorized, authentication token expired. This endpoint belongs to the Codex/model service, not the SocialCrawl MCP.
- Subsequent evidence contains `thread.started`, `turn.started` and 35 completed item events, including activity after the warnings. Trial remains running. This is not currently a terminal execution failure; exact refresh/recovery mechanism is unconfirmed. Monitor for recurrence or an eventual failure.
- Claude logs also contain `rate_limit_event` records with status `allowed`; these are informational quota records, not confirmed rate-limit rejection incidents.

## Claude subscription session limit: October 7 append

- Observed: 2026-10-07T13:17:40.783861+00:00.
- Confirmed model-provider cause: Claude subscription five-hour quota reached; rate_limit_event status rejected, utilization 1, terminal API HTTP 429. Representative Social Fetch task result: "You have hit your session limit; resets 2:20pm (UTC)". Reset is 17:20 Europe/Helsinki on October 7. Candidate-provider balance is not the reported cause.
- Affected trials at this check:
- scrapecreators · `eval-2026-10-06T210248368-0eec4e32` · `scenario-12-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/scrapecreators-social-research-suite/runs/eval-2026-10-06T210248368-0eec4e32/evidence/harbor/appends/826612ba-5f2d-4a5b-bc4b-fd7eb89182e4/intermesh-evaluation/jobs-layoffs-financial-stress__v76qdF4/result.json`.
- scrapecreators · `eval-2026-10-06T210248368-0eec4e32` · `scenario-11-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/scrapecreators-social-research-suite/runs/eval-2026-10-06T210248368-0eec4e32/evidence/harbor/appends/826612ba-5f2d-4a5b-bc4b-fd7eb89182e4/intermesh-evaluation/cerebras-nvidia-challenger__nFcwbHJ/result.json`.
- scrapecreators · `eval-2026-10-06T210248368-0eec4e32` · `scenario-13-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/scrapecreators-social-research-suite/runs/eval-2026-10-06T210248368-0eec4e32/evidence/harbor/appends/826612ba-5f2d-4a5b-bc4b-fd7eb89182e4/intermesh-evaluation/alexandr-wang-meta__4dyeWBK/result.json`.
- socialcrawl · `eval-2026-10-06T221842467-d8176689` · `scenario-11-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/socialcrawl-social-research-suite/runs/eval-2026-10-06T221842467-d8176689/evidence/harbor/appends/0e33add8-ea2a-41d4-bdee-b97789c0613d/intermesh-evaluation/cerebras-nvidia-challenger__sks4QKn/result.json`.
- socialcrawl · `eval-2026-10-06T221842467-d8176689` · `scenario-10-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/socialcrawl-social-research-suite/runs/eval-2026-10-06T221842467-d8176689/evidence/harbor/appends/0e33add8-ea2a-41d4-bdee-b97789c0613d/intermesh-evaluation/marvell-ai-growth__FMHAh8h/result.json`.
- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-12-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/jobs-layoffs-financial-stress__BiynSYx/result.json`.
- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-11-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/cerebras-nvidia-challenger__R63Ly2x/result.json`.
- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-13-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/alexandr-wang-meta__bBCnMEt/result.json`.
- sociavault · `eval-2026-10-06T221842475-ff143333` · `scenario-12-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/sociavault-social-research-suite/runs/eval-2026-10-06T221842475-ff143333/evidence/harbor/appends/3de84ae8-bae4-4242-825f-89ba47b59a1a/intermesh-evaluation/jobs-layoffs-financial-stress__HATWAx8/result.json`.
- sociavault · `eval-2026-10-06T221842475-ff143333` · `scenario-11-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/sociavault-social-research-suite/runs/eval-2026-10-06T221842475-ff143333/evidence/harbor/appends/3de84ae8-bae4-4242-825f-89ba47b59a1a/intermesh-evaluation/cerebras-nvidia-challenger__4uE5koh/result.json`.
- sociavault · `eval-2026-10-06T221842475-ff143333` · `scenario-13-coding-agent-1-repeat-1` · failed; evidence `/Users/ducngo/.intermesh/evaluations/sociavault-social-research-suite/runs/eval-2026-10-06T221842475-ff143333/evidence/harbor/appends/3de84ae8-bae4-4242-825f-89ba47b59a1a/intermesh-evaluation/alexandr-wang-meta__s2inuqu/result.json`.
- Other agents continue. No healthy trials were stopped, no reruns launched, and authentication remains subscription. More queued Claude tasks may also encounter the same limit before reset. Retry selection requires subsequent authorization.

### Append monitoring update 2026-10-07T13:19:42.426739+00:00

- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-14-coding-agent-1-repeat-1`: ApiRateLimitError; trial failed. Evidence: `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/video-motion-model-comparison__t9C5pEi/result.json`. Same Claude session-quota incident when ApiRateLimitError; no rerun performed.

Additional provider-specific affected trials at 2026-10-07T13:19:42.426739+00:00:

- socialcrawl · `eval-2026-10-06T221842467-d8176689` · `scenario-12-coding-agent-1-repeat-1`: ApiRateLimitError; trial failed. Evidence: `/Users/ducngo/.intermesh/evaluations/socialcrawl-social-research-suite/runs/eval-2026-10-06T221842467-d8176689/evidence/harbor/appends/0e33add8-ea2a-41d4-bdee-b97789c0613d/intermesh-evaluation/jobs-layoffs-financial-stress__u5WCTuN/result.json`. Same Claude session-quota incident; no rerun performed.

### Append monitoring update 2026-10-07T13:29:54.809512+00:00

- scrapecreators · `eval-2026-10-06T210248368-0eec4e32` · `scenario-14-coding-agent-1-repeat-1`: ApiRateLimitError; failed. Evidence: `/Users/ducngo/.intermesh/evaluations/scrapecreators-social-research-suite/runs/eval-2026-10-06T210248368-0eec4e32/evidence/harbor/appends/826612ba-5f2d-4a5b-bc4b-fd7eb89182e4/intermesh-evaluation/video-motion-model-comparison__DPtp3ku/result.json`. Same Claude subscription session-quota incident; no retry performed.
- socialcrawl · `eval-2026-10-06T221842467-d8176689` · `scenario-14-coding-agent-1-repeat-1`: ApiRateLimitError; failed. Evidence: `/Users/ducngo/.intermesh/evaluations/socialcrawl-social-research-suite/runs/eval-2026-10-06T221842467-d8176689/evidence/harbor/appends/0e33add8-ea2a-41d4-bdee-b97789c0613d/intermesh-evaluation/video-motion-model-comparison__926Yjo3/result.json`. Same Claude subscription session-quota incident; no retry performed.
- socialcrawl · `eval-2026-10-06T221842467-d8176689` · `scenario-13-coding-agent-1-repeat-1`: ApiRateLimitError; failed. Evidence: `/Users/ducngo/.intermesh/evaluations/socialcrawl-social-research-suite/runs/eval-2026-10-06T221842467-d8176689/evidence/harbor/appends/0e33add8-ea2a-41d4-bdee-b97789c0613d/intermesh-evaluation/alexandr-wang-meta__8Ha6NAZ/result.json`. Same Claude subscription session-quota incident; no retry performed.
- sociavault · `eval-2026-10-06T221842475-ff143333` · `scenario-14-coding-agent-1-repeat-1`: ApiRateLimitError; failed. Evidence: `/Users/ducngo/.intermesh/evaluations/sociavault-social-research-suite/runs/eval-2026-10-06T221842475-ff143333/evidence/harbor/appends/3de84ae8-bae4-4242-825f-89ba47b59a1a/intermesh-evaluation/video-motion-model-comparison__DKMNLLA/result.json`. Same Claude subscription session-quota incident; no retry performed.

### Status check 2026-10-07T14:23:17.940828+00:00

- scrapecreators · `eval-2026-10-06T210248368-0eec4e32` · `scenario-15-coding-agent-1-repeat-1`: ApiRateLimitError. Claude subscription session-limit rejection; same recorded incident. Evidence: `/Users/ducngo/.intermesh/evaluations/scrapecreators-social-research-suite/runs/eval-2026-10-06T210248368-0eec4e32/evidence/harbor/appends/826612ba-5f2d-4a5b-bc4b-fd7eb89182e4/intermesh-evaluation/saas-native-vs-own-agents__LTK6Vkt/result.json`.
- scrapecreators · `eval-2026-10-06T210248368-0eec4e32` · `scenario-16-coding-agent-1-repeat-1`: ApiRateLimitError. Claude subscription session-limit rejection; same recorded incident. Evidence: `/Users/ducngo/.intermesh/evaluations/scrapecreators-social-research-suite/runs/eval-2026-10-06T210248368-0eec4e32/evidence/harbor/appends/826612ba-5f2d-4a5b-bc4b-fd7eb89182e4/intermesh-evaluation/jev-system-one-decisions__GnovfBU/result.json`.
- socialcrawl · `eval-2026-10-06T221842467-d8176689` · `scenario-15-coding-agent-1-repeat-1`: ApiRateLimitError. Claude subscription session-limit rejection; same recorded incident. Evidence: `/Users/ducngo/.intermesh/evaluations/socialcrawl-social-research-suite/runs/eval-2026-10-06T221842467-d8176689/evidence/harbor/appends/0e33add8-ea2a-41d4-bdee-b97789c0613d/intermesh-evaluation/saas-native-vs-own-agents__mQ7xWnp/result.json`.
- socialcrawl · `eval-2026-10-06T221842467-d8176689` · `scenario-16-coding-agent-1-repeat-1`: ApiRateLimitError. Claude subscription session-limit rejection; same recorded incident. Evidence: `/Users/ducngo/.intermesh/evaluations/socialcrawl-social-research-suite/runs/eval-2026-10-06T221842467-d8176689/evidence/harbor/appends/0e33add8-ea2a-41d4-bdee-b97789c0613d/intermesh-evaluation/jev-system-one-decisions__zUvbYre/result.json`.
- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-9-coding-agent-0-repeat-1`: NonZeroAgentExitCodeError. Codex exited during MCP readiness before the task; native tool discovery failed. Underlying reason remains unresolved; not yet a confirmed candidate-service defect. Evidence: `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/spacex-investor-access__fzCKpvH/result.json`.
- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-10-coding-agent-0-repeat-1`: NonZeroAgentExitCodeError. Codex exited during MCP readiness before the task; native tool discovery failed. Underlying reason remains unresolved; not yet a confirmed candidate-service defect. Evidence: `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/marvell-ai-growth__Uwnkjdo/result.json`.
- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-11-coding-agent-0-repeat-1`: NonZeroAgentExitCodeError. Codex exited during MCP readiness before the task; native tool discovery failed. Underlying reason remains unresolved; not yet a confirmed candidate-service defect. Evidence: `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/cerebras-nvidia-challenger__wBiJdMB/result.json`.
- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-8-coding-agent-0-repeat-1`: NonZeroAgentExitCodeError. Codex exited during MCP readiness before the task; native tool discovery failed. Underlying reason remains unresolved; not yet a confirmed candidate-service defect. Evidence: `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/nebius-growth-financing__iho7KeZ/result.json`.
- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-15-coding-agent-1-repeat-1`: ApiRateLimitError. Claude subscription session-limit rejection; same recorded incident. Evidence: `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/saas-native-vs-own-agents__bPWZfkM/result.json`.
- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-16-coding-agent-1-repeat-1`: ApiRateLimitError. Claude subscription session-limit rejection; same recorded incident. Evidence: `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/jev-system-one-decisions__bx7zrS6/result.json`.
- sociavault · `eval-2026-10-06T221842475-ff143333` · `scenario-8-coding-agent-0-repeat-1`: NonZeroAgentExitCodeError. Codex exited during MCP readiness before the task; native tool discovery failed. Underlying reason remains unresolved; not yet a confirmed candidate-service defect. Evidence: `/Users/ducngo/.intermesh/evaluations/sociavault-social-research-suite/runs/eval-2026-10-06T221842475-ff143333/evidence/harbor/appends/3de84ae8-bae4-4242-825f-89ba47b59a1a/intermesh-evaluation/nebius-growth-financing__ZkP78am/result.json`.
- sociavault · `eval-2026-10-06T221842475-ff143333` · `scenario-15-coding-agent-1-repeat-1`: ApiRateLimitError. Claude subscription session-limit rejection; same recorded incident. Evidence: `/Users/ducngo/.intermesh/evaluations/sociavault-social-research-suite/runs/eval-2026-10-06T221842475-ff143333/evidence/harbor/appends/3de84ae8-bae4-4242-825f-89ba47b59a1a/intermesh-evaluation/saas-native-vs-own-agents__DRs4vEe/result.json`.
- sociavault · `eval-2026-10-06T221842475-ff143333` · `scenario-16-coding-agent-1-repeat-1`: ApiRateLimitError. Claude subscription session-limit rejection; same recorded incident. Evidence: `/Users/ducngo/.intermesh/evaluations/sociavault-social-research-suite/runs/eval-2026-10-06T221842475-ff143333/evidence/harbor/appends/3de84ae8-bae4-4242-825f-89ba47b59a1a/intermesh-evaluation/jev-system-one-decisions__W23tmqm/result.json`.

No trials stopped or retried. The advertised Claude reset time has passed; access has not been probed and failed trials remain retained.

### Status check 2026-10-07T14:48:11.982968+00:00

- socialfetch · `eval-2026-10-06T221842467-89c1dbc1` · `scenario-14-coding-agent-0-repeat-1`: NonZeroAgentExitCodeError. Codex exited during MCP discovery before task execution; same readiness failure, root cause unresolved. Evidence: `/Users/ducngo/.intermesh/evaluations/socialfetch-social-research-suite/runs/eval-2026-10-06T221842467-89c1dbc1/evidence/harbor/appends/735cdd94-9490-4e3d-90ca-361b9bc033c8/intermesh-evaluation/video-motion-model-comparison__CU7EftP/result.json`. No retry performed.

## Authorized Claude retries queued after quota reset

- Authorized and checked: 2026-10-07T15:34:03.862170+00:00. Claude Haiku subscription-only probe returned OK; no API-key fallback used.
- Exactly 25 quota-failed Claude additions selected: ScrapeCreators 6, SocialCrawl 7, Social Fetch 6, SociaVault 6. Immutable selection: `/Users/ducngo/.intermesh/launchers/social-append-20261007T123910Z/claude-retry-queue.json`.
- All four original runs remain active and locked. No retry was launched into an active run; healthy Codex work is preserved.
- The ten-minute monitor will dispatch each one-shot batch at concurrency 3 when that provider original run becomes terminal and releases its lock. Dispatcher: `retry-claude.mjs` in the launcher folder. Per-provider retry state files prevent repeat dispatch.
- Only the exact selected Claude failures are authorized; Codex errors and original seven scenarios are excluded. Runtime report replacements are authorized for those trials; native exports and comparison remain pending after final results.

## 2026-10-07T15:46:49.455716+00:00 — Claude quota recovery started in separate runs

The user requested immediate retries after the subscription reset. The original runs remain locked by active Codex work, so the exact 25 Claude quota-failed cells run in four independent recovery evaluations, concurrency 3 each. Same Haiku model, subscription auth, Claude Code 2.1.284 verified inside both prepared images. Scenario definitions match saved originals exactly; preparation briefs copied unchanged. Original queued same-run retry dispatch was superseded in all four state files and the heartbeat; no duplicate retries are authorized.

| Provider       | Recovery run                       | Trials |
| -------------- | ---------------------------------- | ------ |
| scrapecreators | eval-2026-10-07T154502678-dc6ab4d0 | 6      |
| socialcrawl    | eval-2026-10-07T154502678-8aba1f2e | 7      |
| socialfetch    | eval-2026-10-07T154502678-cde8f4c3 | 6      |
| sociavault     | eval-2026-10-07T154502688-65db08cc | 6      |

Original-to-recovery trial identities are recorded in the private launcher manifest: /Users/ducngo/.intermesh/launchers/social-claude-recovery-20261007/manifest.json. Recovery evidence is separate; original results and running trials are preserved. Do not count these 25 as additional benchmark cells. Retain both source identities when selecting recovered outcomes.

Startup: all four providers show native Haiku model activity; no quota rejection observed at this check. SocialCrawl, SociaVault and Social Fetch show direct MCP invocations. ScrapeCreators has discovered MCP tool references but no direct invocation yet; cause unresolved, not a confirmed provider failure. Several active agents attempted python3 and received exit 127 because the runtime lacks Python; Node is available. Large tool responses on Social Fetch and SociaVault exceeded the Read tool limit (25,000 tokens), requiring chunking. These are ongoing task observations, not terminal execution failures. Some ScrapeCreators agents attempted Agent/ScheduleWakeup despite the single-agent prompt; independent interface-only review must inspect this behavior. Preserve evidence and monitor recovery; do not stop healthy tasks or change the image while running.

### 2026-10-07T15:49:50.811043+00:00 — Recovery startup observation resolved

ScrapeCreators recovery run eval-2026-10-07T154502678-dc6ab4d0 now shows direct native MCP calls in retained Claude logs (Twitter search/tweet, LinkedIn search, YouTube search/video/transcript and Reddit search/comments). Earlier absence of direct invocation was temporary; discovery-only startup is no longer the current observation. All four recovery runs show model and MCP activity with zero new terminal execution failures and no observed Claude quota rejection. Ordinary resource-not-found and input-validation responses remain visible, and do not establish authentication or credit exhaustion. Original appended execution now has 69 completed, 31 previously documented errors, 4 active and 16 queued; recovery has 12 active and 13 queued. Both launchers are alive. No resource-pressure incident observed.

## 2026-10-07T15:59:32.950903+00:00 — Claude recovery exhausted five-hour quota again

All 25 authorized Claude recovery trials are terminal: 14 completed execution and 11 execution errors. Native Claude rate_limit_event shows status=rejected, rateLimitType=five_hour, utilization=1.03, resetsAt=1791405000 (2026-10-07 20:30 UTC / 23:30 Europe/Helsinki). Error result: "You've hit your session limit · resets 8:30pm (UTC)". Overage is disabled at organization level; no API billing fallback was used. This is a model-subscription quota blocker, not evidence of social API credit exhaustion or an MCP interface defect. No additional retries are launched.

| Provider       | Completed execution | Execution errors |
| -------------- | ------------------- | ---------------- |
| scrapecreators | 2                   | 4                |
| socialcrawl    | 4                   | 3                |
| socialfetch    | 5                   | 1                |
| sociavault     | 3                   | 3                |

### scrapecreators — eval-2026-10-07T154502678-dc6ab4d0

- scenario-2-coding-agent-0-repeat-1 (alexandr-wang-meta); original scenario-13-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.
- scenario-4-coding-agent-0-repeat-1 (saas-native-vs-own-agents); original scenario-15-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.
- scenario-5-coding-agent-0-repeat-1 (jev-system-one-decisions); original scenario-16-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.
- scenario-3-coding-agent-0-repeat-1 (video-motion-model-comparison); original scenario-14-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.

### socialcrawl — eval-2026-10-07T154502678-8aba1f2e

- scenario-4-coding-agent-0-repeat-1 (video-motion-model-comparison); original scenario-14-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.
- scenario-5-coding-agent-0-repeat-1 (saas-native-vs-own-agents); original scenario-15-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.
- scenario-6-coding-agent-0-repeat-1 (jev-system-one-decisions); original scenario-16-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.

### socialfetch — eval-2026-10-07T154502678-cde8f4c3

- scenario-5-coding-agent-0-repeat-1 (jev-system-one-decisions); original scenario-16-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.

### sociavault — eval-2026-10-07T154502688-65db08cc

- scenario-4-coding-agent-0-repeat-1 (saas-native-vs-own-agents); original scenario-15-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.
- scenario-5-coding-agent-0-repeat-1 (jev-system-one-decisions); original scenario-16-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.
- scenario-3-coding-agent-0-repeat-1 (video-motion-model-comparison); original scenario-14-coding-agent-1-repeat-1; nested ApiRateLimitError and native session-limit rejection.

Original appended runs remain active; original evidence and the seven-workflow baseline are preserved. Completed execution is separate from passed assessment. Recovery runs finalized with no recorded run-level grading/finalization errors. Original launcher remains alive; recovery launcher exited after all commands ended. Current Docker snapshot does not indicate memory pressure. Monitor originals to completion; do not pause the heartbeat yet.

### 2026-10-07T16:39:17.753380+00:00 — Social Fetch original append is terminal

Run eval-2026-10-06T221842467-89c1dbc1 finished with 19/30 appended trials completing execution and 11 previously documented execution errors. Separate recovery run eval-2026-10-07T154502678-cde8f4c3 completed 5 of its 6 mapped quota-failed cells; its Jev cell failed with the renewed quota rejection. Selecting recovery outcomes for those exact cells yields 24 completed executions and 6 execution errors across the 30 Social Fetch appended benchmark cells (5 original Codex readiness errors, 1 remaining Claude quota error). This selection does not modify original evidence. No finalization or grading errors recorded at run level. All other original provider runs remain active, so monitoring continues.

## 2026-10-07T17:10:38.271445+00:00 — Six Codex execution-error retries authorized and launched

Social Fetch: supported saved-run batch retry of scenario-8,9,10,11,14-coding-agent-0-repeat-1 in eval-2026-10-06T221842467-89c1dbc1, concurrency 3. SociaVault: separate run eval-2026-10-07T171003716-dbfabc5b under sociavault-social-research-suite, nebius-growth-financing, mapping original scenario-8-coding-agent-0-repeat-1 to new scenario-0-coding-agent-0-repeat-1. Original SociaVault run remains active and unchanged. Model gpt-6-luna and subscription authentication preserved; normal CLI still serializes shared login acquisition. Failed original evidence copied privately before supported replacement to /Users/ducngo/.intermesh/launchers/social-codex-retry-20261007T1715/before-retry; manifest preserves identities. Dry runs ready with no blockers. Both retry operations reached running/task phase; native Codex task activity may wait for shared login. This is launch confirmation, not proof of recovery success. Prior cause remains generic Codex exited during MCP readiness (nested NonZeroAgentExitCodeError); later successful same-provider Codex tasks supported retrying. Do not add retries automatically; monitor exact six trials alongside ongoing original work.

### 2026-10-07T17:19:28.779798+00:00 — Codex recovery passed startup on both providers

Social Fetch original-run retry scenario-8-coding-agent-0-repeat-1 has active native Codex task output. SociaVault recovery run eval-2026-10-07T171003716-dbfabc5b scenario-0-coding-agent-0-repeat-1 has completed task execution and entered debrief, with native Codex logs retained. Neither has a new terminal execution error at this check. This confirms progress beyond the previous startup failure, not final assessment success. Remaining login waits are expected; both launchers remain alive, no Docker memory-pressure incident observed.

### 2026-10-07T17:40:03.880571+00:00 — Two Codex retry cells completed execution

SociaVault recovery run eval-2026-10-07T171003716-dbfabc5b scenario-0-coding-agent-0-repeat-1 completed execution (maps to original scenario-8-coding-agent-0-repeat-1). No run finalization/grading errors recorded. Social Fetch saved retry scenario-8-coding-agent-0-repeat-1 completed execution; scenario-9 is active with native Codex log and the other three retries queued. No renewed Codex readiness failure observed in the retry batch at this check. Original SocialCrawl and SociaVault workers are waiting for shared-login turns while Social Fetch advances; this is not an execution failure.

## 2026-10-07 20:09 UTC — All authorized social appends and retries terminal

All 120 appended benchmark cells are terminal after exact recovery selection: 109 completed execution and 11 Claude subscription quota execution errors. All six authorized Codex retries completed execution; the prior readiness failure did not recur in those retries, but its original root cause remains unresolved. Social Fetch retry batch finished at 20:07:45 UTC. Original and retry launchers have exited; no evaluation Docker containers remain. No run-level grading or finalization errors were recorded in the four original runs.

- scrapecreators: execution {"completed": 26, "failed": 4}; assessments {"unassessable": 3, "passed": 14, "failed": 9, "error": 4}; original run eval-2026-10-06T210248368-0eec4e32; Claude recovery eval-2026-10-07T154502678-dc6ab4d0.
- socialcrawl: execution {"completed": 27, "failed": 3}; assessments {"failed": 14, "passed": 12, "unassessable": 1, "error": 3}; original run eval-2026-10-06T221842467-d8176689; Claude recovery eval-2026-10-07T154502678-8aba1f2e.
- socialfetch: execution {"completed": 29, "failed": 1}; assessments {"failed": 14, "passed": 15, "error": 1}; original run eval-2026-10-06T221842467-89c1dbc1; Claude recovery eval-2026-10-07T154502678-cde8f4c3.
- sociavault: execution {"completed": 27, "failed": 3}; assessments {"failed": 11, "passed": 16, "error": 3}; original run eval-2026-10-06T221842475-ff143333; Claude recovery eval-2026-10-07T154502688-65db08cc.

Claude outcomes are selected using all 25 exact original/recovery mappings in the Claude launcher manifest; SociaVault Codex Nebius uses eval-2026-10-07T171003716-dbfabc5b/scenario-0-coding-agent-0-repeat-1 mapped to original scenario-8-coding-agent-0-repeat-1. Social Fetch five Codex retries replaced only selected records, with original failed evidence retained privately in before-retry. Recovery attempts do not add benchmark cells. Original seven workflows retain 84 results: {"failed": 31, "passed": 52, "unassessable": 1}. Remaining execution errors are model-provider subscription quota failures; no candidate-service credit exhaustion or Docker pressure was confirmed. Assessments include agent self-review; independent quote/citation and interface-defect verification remains pending. No additional retries or billing changes authorized.

## 2026-10-07T20:56:42.296432+00:00 — Eleven Claude quota retries authorized after reset

Retry selection: ScrapeCreators 4, SocialCrawl 3, Social Fetch 1, SociaVault 3; exact IDs and original mappings retained in /Users/ducngo/.intermesh/launchers/social-claude-retry-20261007T2055/manifest.json. Supported saved-run batches target only eleven ApiRateLimitError records in the separate Claude recovery runs, concurrency 3 per provider, preserving all prior evidence/report bytes privately in before-retry. Haiku 4.5 subscription and prepared candidates unchanged. Bounded recovery check used the authorized Social Fetch Jev retry: native Haiku assistant responses and five_hour status allowed confirmed the quota rejection no longer occurs at startup. Native discovery ran successfully; direct retrieval remains under observation. Remaining ten launched after this model recovery check. No API billing fallback, new benchmark cells or original-84 replacement.

## 2026-10-07 21:17 UTC — All eleven Claude quota retries completed

All eleven selected Claude Haiku 4.5 subscription retries completed execution. No nested execution exceptions or run-level grading/finalization errors recorded. All four recovery runs terminal; both retry launchers exited and no evaluation Docker containers remain. No renewed quota rejection observed. Social Fetch Jev used direct MCP search and comment/reply retrieval beyond discovery. Saved native logs retain tool results; independent source verification remains pending. Retry assessments: {"passed": 6, "unassessable": 1, "failed": 4}.

- scrapecreators: {"completed": 30}; assessments {"unassessable": 4, "passed": 16, "failed": 10}; Claude recovery eval-2026-10-07T154502678-dc6ab4d0.
- socialcrawl: {"completed": 30}; assessments {"failed": 15, "passed": 14, "unassessable": 1}; Claude recovery eval-2026-10-07T154502678-8aba1f2e.
- socialfetch: {"completed": 30}; assessments {"failed": 14, "passed": 16}; Claude recovery eval-2026-10-07T154502678-cde8f4c3.
- sociavault: {"completed": 30}; assessments {"failed": 13, "passed": 17}; Claude recovery eval-2026-10-07T154502688-65db08cc.

Final selection maps all 25 Claude recovery outcomes to original quota-failed cells using social-claude-recovery-20261007/manifest.json, plus SociaVault Codex Nebius recovery eval-2026-10-07T171003716-dbfabc5b/scenario-0-coding-agent-0-repeat-1 and five Social Fetch supported same-run Codex replacements. Latest eleven retry manifest: social-claude-retry-20261007T2055/manifest.json; earlier failed evidence/report bytes retained in before-retry. Total appended benchmark remains 120 cells, all completed execution. Original seven workflows/84 results preserved: {"failed": 31, "passed": 52, "unassessable": 1}. Historical quota errors resolved by authorized retries; original Codex readiness root cause unresolved despite six successful retries. Assessment failures and unassessable outcomes remain separate from execution recovery and are not automatically attributed to API defects. Independent quote/citation and provider-interface defect review remains pending. Repository comparison exports have not been refreshed or published by this monitoring action. Monitoring paused after completion.

### 2026-10-07 21:17 UTC — ScrapeCreators video retry execution completed, assessment unassessable

Run eval-2026-10-07T154502678-dc6ab4d0, scenario-3-coding-agent-0-repeat-1 maps to original scenario-14-coding-agent-1-repeat-1 (video-motion-model-comparison). Saved debrief reports delegation to a general-purpose subagent despite the single-agent task constraint, and says direct MCP calls/responses from that delegated research were not visible in its review. retrieval-success and interface-only self-reviews are unassessable; other reviews passed. Classification: agent behavior and evidence/review coverage limitation, not a confirmed candidate API defect or quota failure. Independent inspection of delegated native evidence remains pending; no further rerun authorized.

## 2026-10-08 07:40 UTC — Explicit no-delegation video retry authorized

Human authorized one retry of ScrapeCreators Claude video-motion-model-comparison with no delegation. New evaluation scrapecreators-social-video-no-delegation-2026-10-08, run eval-2026-10-08T074017715-82e05385, scenario-0-coding-agent-0-repeat-1. Maps prior recovery eval-2026-10-07T154502678-dc6ab4d0/scenario-3-coding-agent-0-repeat-1 and original scenario-14-coding-agent-1-repeat-1. Prior result/evidence untouched. Same Haiku 4.5 subscription, inputs, reviews and deterministic requirements; task prompt explicitly prohibits Agent, Task, subagents, delegated research and other model processes. Current configuration offers no hard tool-disable control, so compliance will be checked in native history. Setup and dry run succeeded; native Haiku responses and allowed quota events confirm actual startup. Direct MCP retrieval and no-delegation compliance pending verification. Monitoring resumed for this one run.

## 2026-10-08 07:51 UTC — No-delegation video retry completed execution, failed retrieval

Evaluation scrapecreators-social-video-no-delegation-2026-10-08, run eval-2026-10-08T074017715-82e05385, scenario-0-coding-agent-0-repeat-1 completed execution with failed assessment. Native task/debrief history contains Read, ToolSearch, Bash and Write; no Agent/Task calls, no MCP retrieval tool calls. No additional Claude/Codex/OpenCode model process invocation was found in retained Bash commands. Two ToolSearch calls loaded schemas; debrief and output report zero social records and inability to invoke tools directly. Deterministic grader confirms 0 interface calls. All three required output files exist, but retrieval/coverage/source-support/collection-integrity/interface-only self-reviews failed. No nested execution exception or run grading/finalization error; quota events allowed.

No-delegation instruction was followed in retained evidence, but direct retrieval did not recover. The observed boundary is tool discovery followed by no actual invocation. The agent attributes this to an invocation mechanism issue; this does not independently establish a runner or API defect. Candidate service produced no retrieval response to assess. Classify as unresolved agent tool invocation / client-runner interaction cause, pending deeper independent diagnosis. Do not launch another retry automatically. Prior benchmark result remains preserved; stricter-prompt run is separate and has not been selected into the published comparison. Monitoring paused.

### 2026-10-08 — Native-history diagnosis of discovery-without-invocation

Inspected steps/task/agent/claude-code.txt for no-delegation run eval-2026-10-08T074017715-82e05385. First ToolSearch requested nonexistent generic search/get names and returned no matches. Second selected seven real ScrapeCreators tools and returned native tool_reference entries. Thereafter Claude repeatedly announced it would invoke searches, but executed Bash cat/echo commands that wrote plans, parameter JSON and invocation descriptions; none invoked an MCP tool. No MCP execution rejection exists because no MCP call was submitted. The claimed missing invocation mechanism is an agent explanation, not an observed runtime error. Comparator recovery scenario-2-coding-agent-0-repeat-1 used Claude Code 2.1.284 and retained 14 direct ScrapeCreators invocations, showing the same provider/client path can invoke tools. Evidence favors agent failure to transition from ToolSearch to native tool invocation; a trial-specific deferred-tool client problem cannot be fully excluded without request-level diagnostics. This corrects interpreting the agent wording as proof of environment or API failure.

## 2026-10-08T08:08:45.250898+00:00 — Four ScrapeCreators unassessable reruns authorized

Human clarified the four unassessable ScrapeCreators cells and requested reruns. Supported same-run batches launched with concurrency 3: Codex Micron scenario-7 and Marvell scenario-10 in eval-2026-10-06T210248368-0eec4e32; Claude jobs/layoffs scenario-1 and video scenario-3 in recovery eval-2026-10-07T154502678-dc6ab4d0. Same saved models, subscription authentication, inputs and prompts retained. Three had invalid debrief JSON; video prior self-review lacked direct retrieval verification after delegation. Original trial records, Harbor evidence and both result bundles preserved privately under /Users/ducngo/.intermesh/launchers/scrapecreators-unassessable-retry-20261008/before-retry; manifest retains exact mappings. Separate no-delegation diagnostic untouched. Both dry runs ready, no blockers. This is an authorized assessment-recovery attempt, not evidence of improved first-attempt reliability; retain earlier outcomes. Monitoring resumed.

### 2026-10-08 10:21 UTC — Claude assessment recovery terminal; Codex debrief model warning

Claude jobs/layoffs scenario-1 in eval-2026-10-07T154502678-dc6ab4d0 completed execution and passed assessment; retained native history has 11 direct MCP tool calls, no Agent/Task calls, allowed quota events and no nested execution exceptions. Claude video scenario-3 completed execution but failed assessment: 0 MCP retrieval calls, no Agent/Task calls; same discovery-without-invocation behavior persists. Both reviews available and run-level grading/finalization errors empty.

Codex Micron scenario-7 in eval-2026-10-06T210248368-0eec4e32 completed task phase and entered debrief. Debrief codex.txt records model-list refresh request timed out, then thread.started and turn.started. No final response or nested terminal error yet. Treat as model-provider/network refresh warning with unresolved impact, not a confirmed MCP service failure. Codex process remains present; Marvell scenario-10 queued behind the batch. Docker memory snapshot does not indicate pressure. Continue monitoring; no additional retries or stopping authorized.

## 2026-10-08 10:32 UTC — Four ScrapeCreators unassessable retries terminal

All four authorized same-prompt reruns completed execution, with no nested execution exceptions or recorded grading/finalization errors. Outcomes: Codex Micron scenario-7 failed assessment; Codex Marvell scenario-10 unassessable; Claude jobs/layoffs recovery scenario-1 passed; Claude video recovery scenario-3 failed. Prior invalid JSON debriefs replaced by available reviews. Marvell collection-integrity self-review remains unassessable because the agent reports checking the CSV header/row count without actually parsing the CSV. This is a verification coverage limitation, not a JSON parse failure or proven malformed CSV. Claude video again performed no MCP retrieval, with no delegation observed; diagnosis remains agent tool invocation behavior / client interaction rather than a confirmed API rejection. Micron debrief model-list timeout warning recovered and a final review was recorded. No new candidate-service payment or Docker-pressure failure confirmed.

Updated retained appended selection: ScrapeCreators 17 passed/12 failed/1 unassessable; SociaVault 17/13/0; Social Fetch 16/14/0; SocialCrawl 14/15/1. All 120 completed execution; total 64 passed/54 failed/2 unassessable/0 execution errors. Before these four selected reruns: 63/52/5/0; preserve prior outcomes privately under scrapecreators-unassessable-retry-20261008/before-retry and report recovery separately. Original 84 remain 52 passed/31 failed/1 unassessable. Separate stricter no-delegation diagnostic unchanged. Independent quote/citation and provider-defect verification remains pending; repository/published comparison not refreshed. Monitoring paused; no further trials authorized.
