#!/usr/bin/env bash
set -euo pipefail
node prepare-workflow.mjs netlify release-and-recover
