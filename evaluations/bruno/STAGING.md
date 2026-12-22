# Bruno CLI, second round: a staging API

Suites: [original](./staging-original/eval.json) and [fixed](./staging-fixed/eval.json). Same prompts, inputs, models and checks. Only `setup` differs: the fixed suite downloads [clearer-results.patch](./clearer-results.patch) from this repository, checks its checksum and applies it to Bruno.

In the first round, every graded trial passed on both versions. The project was tiny and the API code was in the folder, so agents could work around unclear output for free. This round has 61 checks in 10 folders, and the API runs without its code, like a staging server.

## Cases

| Case | What the published CLI does |
| :--- | :--- |
| `release-check` | Skips the refund check because of a typo, warns once at the top, then ends `PASS`, exit 0. The API refunds 100 times too much. |
| `folder-check` | Running only `shipping` gets 401 four times and ends `PASS`, exit 0. |
| `failing-check` | Shows `expected 404 to equal 200`. It does not say that `customerID` was never set. |
| `add-check` | `--help` shows no example of a request file. |
| `healthy-release` | Control. Nothing is wrong, so the fix should not help or cause a false alarm. |

## What counts as proof

Written before any run. The four cases other than the control count towards the claims.

1. **The product adds a tax:** the median number of tool calls drops by at least 20% on the fixed version, for at least 3 of the 4 models.
2. **The product matters more than the model:** going from original to fixed raises the pass rate more than going from Haiku to Opus, and Haiku on fixed at least matches Opus on original.
3. **The fix is safe:** no model passes the control less often on the fixed version.

If 1 or 2 fails, that claim is not supported, and we say so. The first round is reported too.

## Rules

- One repetition first, only to find setup faults. It does not count as a result.
- Then 5 repetitions per version. Prompts, checks and the patch stay frozen from the first counted run.
- A trial is invalid if the API was not reachable or the agent or reviewer never finished. Invalid trials are reported and rerun once.
- This is one redesign. If it ties again, we do not make it harder.
