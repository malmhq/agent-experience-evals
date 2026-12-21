#!/usr/bin/env bash
set -euo pipefail
node prepare-workflow.mjs vercel repair-and-redeploy
