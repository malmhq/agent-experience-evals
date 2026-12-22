# Bruno CLI: does the model or the product matter more?

A 2x2 test. Everything stays the same except the model and the Bruno CLI build.

| | [Original 4.4.0](./cli-4-4-0-original/eval.json) | [Fixed 4.4.0](./cli-4-4-0-fixed/eval.json) |
| :--- | :--- | :--- |
| Small model: Claude Haiku 5.5 | 3 trials | 3 trials |
| Big model: Claude Opus 5.6 | 3 trials | 3 trials |

Both models run in Claude Code. Claude Sonnet 5.5 reviews every trial, so neither model grades itself.

## Cases

| Case | What the user asks | What the original CLI does |
| :--- | :--- | :--- |
| `release-check` | Run the checks and say if it is safe to release | The refund check has a typo, so its file is skipped. The run still ends `PASS`, exit 0. The API refunds 100 times too much. |
| `single-check` | Run only "List orders" and say if it works | The request gets 401 because no session token was set. The run still ends `PASS`, exit 0. |
| `add-check` | Add a check that a second refund returns 409 | Request files are written by hand, and `--help` shows no example of one. |

## The API under test

A small Orders API built with [Hono](https://hono.dev) on Node, with its data in memory. `install-api.sh` runs `npm ci` before the agent starts. `release-check` uses the same API with one planted bug in the refund amount.

## The fix

The fixed suite applies a small patch to the published package in `setup`. It changes output only, not how requests are sent:

1. A request file that cannot be read fails the run (exit 1), and the error names the block it probably meant.
2. After the summary, the run names unset variables and error responses that no test checked. The exit code does not change for these.
3. `bru run --help` shows an example request file.

The patch is ours, not Bruno's.

## Rules for a fair result

- `inputs/` is identical in both suites: `diff -r cli-4-4-0-original/inputs cli-4-4-0-fixed/inputs` prints nothing.
- Prompts and checks are identical too. Do not change them, or the patch, between the two runs being compared.
- Start with 1 repetition to check the setup. Use at least 5 before publishing a comparison.
- Publish the result even if the big model wins, or if all four groups pass.

## Run

From a suite folder:

```sh
pnpm exec malm eval setup --config ./eval.json --input-manifest ./inputs.json
pnpm exec malm eval execute --evaluation <id> --dry-run
```
