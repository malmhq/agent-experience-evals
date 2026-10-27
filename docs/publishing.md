# Publishing reports

Maintainer reference for the report catalog and the object-storage mirror.
Contributors never run the publisher; it runs only from GitHub Actions on
`main`.

## Evaluation catalog

`reports/evaluations/catalog.json` is the generated directory and run-history
index for all published reports. It contains identities, interfaces, versions,
dates, outcome summaries and result paths, without trials, feedback or traces.

- After changing published results, run `pnpm reports:catalog` and commit the
  updated catalog.
- `pnpm reports:validate` checks the catalog against the saved results.
- Never edit the catalog manually.

The website loads full results and traces only when requested. Catalog
responses have a 60-second cache lifetime. Publish a catalog before deploying
the website reader that depends on it.

## Unlisted reports

`reports/private-evaluations/` holds native bundles that are shared by link
but never listed. The publish workflow does not mirror that folder, and the
catalog does not include it. To share runs, export, scan and upload them with:

```sh
pnpm exec tsx scripts/share-private-reports.ts --slug <name> --title <text> \
  --report <label>=<run-id> [--report ...] [--allow-env <NAME>] [--upload]
```

The script exports each run with `inter eval results --export`, blocks the
upload if any file contains a value from the evaluation's `.env`, a key or
token pattern, or a personal path, then uploads under `private-evaluations/`
in the reports bucket with a `noindex` index page. It runs as a dry run unless
`--upload` is passed, needs the same credentials as the publisher, and refuses
to write to the public prefix. Anyone with the link can open the files.

## Mirroring to object storage

The [`Publish reports`](../.github/workflows/publish-reports.yml) workflow
mirrors the current contents of `reports/evaluations/` and
`reports/comparisons/` whenever either directory changes on `main`. It can also be started manually from `main` to reconcile the
full mirror.

What it does:

1. Validates every report bundle.
2. Uploads each evaluation's manifest, HTML report, and declared public
   traces. Comparison bundles publish `results.html`, `results.json`, and any
   `model-costs.json`, `api-costs.json`, or `costs.csv`; unexpected files are
   rejected before publication. Edits overwrite the corresponding object keys.
3. Regenerates and uploads the catalog after all report artifacts uploaded
   successfully. An earlier upload failure leaves the previous remote catalog
   in place.
4. Deletes objects under the prefix that no longer exist in Git.
5. Retains each comparison's exact `results.json` bytes as an immutable
   snapshot (see [Comparison snapshots](#comparison-snapshots)).

Comparisons are separate from the evaluation catalog.

The publisher checks each bundle's file inventory and linked identities. It
does not check the complete result/trace payload schemas or detect arbitrary
secret values. Those contracts are owned by Intermesh and the landing
application, so public exports still require human review before committing.

### Configuration

Set these variables and secrets in the GitHub environment `malm-reports`
before enabling the workflow. Restrict that environment to the `main` branch.
Environment credentials target the Malm Cloudflare account; repository-level
credentials from the old account are not the active publisher configuration.

| Name                           | Type     | Purpose                                                                               |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------- |
| `R2_REPORTS_ENDPOINT_URL`      | Variable | Cloudflare R2 S3-compatible endpoint URL                                              |
| `R2_REPORTS_REGION`            | Variable | R2 region; use `auto`                                                                 |
| `R2_REPORTS_BUCKET`            | Variable | Destination bucket                                                                    |
| `R2_REPORTS_PREFIX`            | Variable | Dedicated destination prefix, such as `evaluations`                                   |
| `R2_REPORTS_FORCE_PATH_STYLE`  | Variable | Set to `true` for providers that require path-style addressing; otherwise leave unset |
| `R2_REPORTS_ACCESS_KEY_ID`     | Secret   | Cloudflare R2 object-write credential ID                                              |
| `R2_REPORTS_SECRET_ACCESS_KEY` | Secret   | Cloudflare R2 object-write credential secret                                          |

For Cloudflare R2:

1. Set `R2_REPORTS_ENDPOINT_URL` to
   `https://<account-id>.r2.cloudflarestorage.com`.
2. Create a bucket and an R2 API token limited to object read and write for
   that bucket.
3. Use the token's S3 access key ID and secret as the two GitHub secrets.

Other S3-compatible stores work by changing the endpoint, region, and
credentials.

### Public archive

Connect the bucket to the custom domain `reports.malmhq.com` in Cloudflare and
set `R2_REPORTS_PREFIX` to `evaluations`. For example,
`reports/evaluations/metabase-2026-09-26T164619891Z/report.html` is then served
at
`https://reports.malmhq.com/evaluations/metabase-2026-09-26T164619891Z/report.html`.

Comparison files use `<prefix>/comparisons/<bundle>/<filename>`, for example
`https://reports.malmhq.com/evaluations/comparisons/search-research-suite-2026-10-04/results.html`.

The workflow uploads objects only. It does not make the bucket public or
configure the custom domain.

> [!WARNING]
> `R2_REPORTS_PREFIX` must be a dedicated prefix. The publisher deletes every
> object beneath it that no longer exists in Git. Keep unrelated objects and
> other applications outside that prefix. The mirror holds current object keys
> only; provider-side versioning or backups may retain older versions.

### Comparison snapshots

The workflow also stores each comparison's exact `results.json` bytes at
`writings/comparisons/<sha256>/results.json`, outside the report mirror, using
the same credentials. Existing snapshots are never overwritten or removed by
mirror cleanup. Blog articles can pin this object key and verify its hash, so
later report updates do not change their source data. Publish and verify the
snapshot before merging an article that references it.

## History: October 2026 format backfill

A one-off migration updated the ten report folders that predate native public
bundles, in place, without running or grading evaluations again:

- All 609 attempts, result classifications, scores, and original HTML bytes
  (renamed to `report.html`) are preserved.
- Identity comes from reviewed evaluation configurations. Task text was checked
  against every retained HTML attempt.
- Four runs include 418 native public traces. The other 191 attempts declare
  their native traces unavailable; traces already visible in the original HTML
  remain there.

This is not a legacy compatibility mode in the CLI and there is no permanent
migration script. Future reports use native exports directly.

## History: search-provider comparison consolidation

[`reports/comparisons/search-research-suite-2026-10-04/`](../reports/comparisons/search-research-suite-2026-10-04/)
combines one latest result bundle per search provider: 210 retained trials
across seven workflows, ten providers, and three clients. No evaluations were
rerun.

- Combined bundles are labelled as derived. Each trial preserves its original
  source run/trial identity and public trace bytes.
- All 210 retained public traces were verified against their source identities
  and SHA-256 hashes; 199 are size-limited. Outcome, review and usage values are
  unchanged.
- The report validator checks each retained trace against its declared source
  evaluation, run, trial and schema version, including mixed-source recovery
  bundles.
- Earlier per-provider runs, traces, and setups remain in the repository.
  Additional retry snapshots and recovery-only setups are kept privately.
- On October 12, 31 cells were refreshed (Keenable, Tavily, Parallel,
  Firecrawl, TinyFish, Nimble) and the comparison now points at the derived
  `*-2026-10-12T181409Z` provider reports. See the
  [refresh notes](evaluations/search-refresh-2026-10-12/README.md).

## History: social-provider comparison consolidation

[`reports/comparisons/social-research-suite-2026-10-07/`](../reports/comparisons/social-research-suite-2026-10-07/)
has 204 retained trials: 17 workflows, four providers and three clients.

- The original 84 results are unchanged; the 120 additions include authorized
  recovery attempts.
- The four main social evaluation setups contain all 17 workflows. Recovery
  and diagnostic setups remain private; report rows retain their original
  source identities.
- Each combined provider report contains 51 selected trials. They preserve
  native source identities and public trace bytes; native exports and
  recovery-only bundles are archived privately. No additional trials were run
  for the consolidation.
- Landing scores use passed / (passed + failed); comparison workflow pass rates
  include all 51 trials. Unassessable outcomes remain visible.
- [Append notes](evaluations/social-research-suite-append-2026-10-07.md)
  document the local runner exception for subscription authentication.
  [Execution incidents](evaluations/social-research-suite-run-incidents.md)
  record failures and authorized recoveries.
