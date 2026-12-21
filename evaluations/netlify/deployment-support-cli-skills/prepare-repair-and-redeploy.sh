#!/usr/bin/env bash
set -euo pipefail
node prepare-workflow.mjs netlify repair-and-redeploy
