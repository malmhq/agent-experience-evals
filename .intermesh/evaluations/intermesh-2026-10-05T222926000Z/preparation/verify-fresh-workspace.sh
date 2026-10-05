#!/usr/bin/env bash
set -euo pipefail

# This installation scenario starts without workspace state or skills. Harbor
# creates a separate disposable container per trial; teardown removes all writes.
# Fail rather than silently testing an already installed workspace.
test ! -e .agents/skills
test ! -e .intermesh
