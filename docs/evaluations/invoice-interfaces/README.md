# Invoice interface evaluations

Two read-only evaluations: Invoice Ninja through the pinned DSS-AI community MCP,
and Zoho Invoice through its official hosted MCP. Each has one
[eight-workflow configuration and combined report](comparison/README.md), covering
Claude Code/Haiku and Codex/Luna. Earlier pilot configurations remain archived
privately and are excluded from this PR.

The synthetic fixture contains six customers and 240 EUR invoices per product,
with an as-of date of 2026-10-21. Setup writes only to dedicated test companies;
trials only read. Credentials, resolved IDs, raw readbacks and generated expected
CSV files stay outside Git and outside agent workspaces.

## Runner and authentication

Registry `@malmhq/intermesh-cli@0.4.5` rejects subscription `auth` configuration.
These executions used the authorized local build of merged Intermesh main
`53d2a84ec08f2102f1d6c55bb6664432fe9632ba`. It reports 0.4.5 but differs from the
registry artifact. Codex also required a two-line local ownership fix: after
uploading its generated configuration, assign the file to the trial user.
Six runner regression checks passed. The patch and package fingerprints remain
with the private execution records; that fix is not part of this PR.

Claude Code 2.1.284 used `claude-haiku-4-5-20251001` and
`CLAUDE_CODE_OAUTH_TOKEN`. Codex 0.159.0 used `gpt-6-luna` and a dedicated
subscription file referenced by `CODEX_AUTH_JSON_PATH`. Interface secret names
are `INVOICE_NINJA_MCP_TOKEN` and `ZOHO_INVOICE_RELAY_TOKEN`.
No values belong in `eval.json`. Do not switch to API billing to work around
registry validation. Source runtime images and run/trial mappings are recorded
in each report JSON. All executions are complete; any new launch needs fresh
readiness and capacity checks.

## Invoice Ninja: new disposable stack

Requirements: Python 3.11+, Git and Docker Compose. From the repository root:

```sh
rtk proxy python3 docs/evaluations/invoice-interfaces/setup-ninja.py ~/.intermesh/invoice-interfaces-20261021
rtk proxy python3 docs/evaluations/invoice-interfaces/comparison/fixtures.py ~/.intermesh/invoice-interfaces-20261021/comparison
rtk proxy python3 docs/evaluations/invoice-interfaces/comparison/seed-ninja.py ~/.intermesh/invoice-interfaces-20261021
```

`setup-ninja.py` bootstraps seven base records from `fixtures.json`. Its bootstrap
seeder rejects an already expanded dataset; use the comparison seeder after
expansion. Never point it at another company. Mail is logged locally and no
payment gateway is set. Synthetic payment entries move no money.

The vendor image is pinned by digest in `compose.json`; Docker configuration
is based on `95fa5e6841e22999213eb296861c65e5c9c36194`. The DSS MCP is pinned at
`f822b554c52676a7e75953c65e2578d9c9fa89dc`; `mcp-image.json` records its local
resolved image. Upstream Python dependencies float, so rebuilding that commit
can change the image. Resolved dependency inventories stay private.

UI: `localhost:18012`; MCP: `localhost:18539/mcp`, both loopback only. Docker
trials use `host.docker.internal:18539/mcp`. The API token stays in the MCP
container; trials get a separate bearer token. Invoice creation, status changes,
sending and cancellation are disabled in `instanz.yaml`. Seven unrelated write
tools remain visible in the 20-tool catalog; prompts permit reads only.

## Zoho: organization, imports and relay

The owner approved offline read access to invoices, contacts and settings in the
dedicated EU organization `Intermesh Invoice Evaluation`. Its selected official
MCP catalog has nine read tools: list/get invoices, contacts, items and
organizations, plus invoice payment history. This is not the full vendor catalog.

Keep the hosted endpoint as `url` in a private `zoho-upstream.json` under the
deployment directory, with mode 0600. Then:

```sh
rtk proxy python3 docs/evaluations/invoice-interfaces/setup-zoho-relay.py ~/.intermesh/invoice-interfaces-20261021
rtk proxy python3 docs/evaluations/invoice-interfaces/prepare-zoho-imports.py ~/.intermesh/invoice-interfaces-20261021
```

The relay generates a separate bearer token, binds to `localhost:18540/mcp`,
strips downstream Authorization and rejects redirects. It runs read-only without
Linux capabilities and reuses the resolved DSS image as a Python runtime.
Tools and data come from Zoho; the credential-bearing URL stays outside trials.

For a new organization, import the base two customers and seven invoices, then
the comparison generator's four customers and 233 new invoices. Use Skip
Duplicates for customers. Invoice imports are not an idempotent reset: inspect
numbers and import only missing records. Imports can create drafts despite the
supplied status; mark intended issued invoices sent without emailing. Preserve
intended drafts and verify the two-line 10% discounted invoice. Record synthetic
Cash payments of EUR 200 on EVAL-1002 and EUR 400 on EVAL-1006, dated 2026-10-20,
with references EVAL-PAY-1002 and EVAL-PAY-1006. Disable thank-you emails. No gateway
is used. There is no automated Zoho reset or write evaluation.

## Read-only verification

After preparation, run the current completeness probe:

```sh
rtk proxy python3 docs/evaluations/invoice-interfaces/comparison/probe.py ~/.intermesh/invoice-interfaces-20261021
```

It checks 240 invoices and six customers per product, discount details and payment
references through Docker and authenticated MCP paths. Zoho must return structured
success and API code 0; discovery or HTTP success alone is insufficient. Ninja
also has independent REST seed readback. Zoho MCP reads are compared with the
authored fixture; independent Zoho REST credentials were not provisioned.
The post-run fixture check passed.

References: [Invoice Ninja Docker](https://github.com/invoiceninja/dockerfiles),
[pinned DSS MCP](https://github.com/DSS-AI/invoice-ninja-mcp/tree/f822b554c52676a7e75953c65e2578d9c9fa89dc),
[Zoho MCP integration](https://www.zoho.com/us/invoice/help/ai/zoho-mcp-integration.html).
