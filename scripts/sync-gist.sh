#!/usr/bin/env bash
# sync-gist.sh — deploy the repo's install.ps1 to the student-facing Gist.
#
# WHY THIS EXISTS: students install via
#   iwr -useb https://gist.githubusercontent.com/smorchestraai-code/<ID>/raw/install.ps1 | iex
# The Gist is a SEPARATE artifact from this repo. Pushing to GitHub does NOT
# update the Gist — so an install.ps1 fix is not "shipped" until this runs.
# (See .claude/lessons.md L-004 — merge != deploy for Gist-distributed scripts.)
#
# Usage:  bash scripts/sync-gist.sh
# Requires: gh CLI authed as the Gist owner with the 'gist' scope.
set -euo pipefail

GIST_ID="6bc5921d54a8695576ee0d72485fbc95"
RAW_URL="https://gist.githubusercontent.com/smorchestraai-code/${GIST_ID}/raw/install.ps1"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${REPO_ROOT}/install.ps1"

[ -f "$SRC" ] || { echo "✗ ${SRC} not found"; exit 1; }

echo "→ Pushing ${SRC} to Gist ${GIST_ID} ..."
gh gist edit "$GIST_ID" -f install.ps1 "$SRC"

echo "→ Verifying the student-facing /raw/ URL serves the new content ..."
# Compare a fingerprint (the Version banner line) between local and the live raw URL.
# Capture full bodies first, then grep — piping curl straight into `grep -m1`
# closes the pipe early and trips curl with SIGPIPE (exit 56).
LIVE_BODY="$(curl -fsSL "$RAW_URL")"
# Here-strings (not pipes) feed grep, so `grep -m1` exiting early can't SIGPIPE
# an upstream producer (which trips exit 141 under `set -o pipefail`).
LOCAL_VER="$(grep -m1 'Version:' "$SRC" | tr -d '\r')"
LIVE_VER="$(grep -m1 'Version:' <<<"$LIVE_BODY" | tr -d '\r')"
echo "   local: ${LOCAL_VER}"
echo "   live : ${LIVE_VER}"
if [ "$LOCAL_VER" = "$LIVE_VER" ]; then
  echo "✓ Gist deployed — students now download the current install.ps1."
else
  echo "✗ Live Gist banner does not match local yet (CDN may lag a minute). Re-check the raw URL." >&2
  exit 1
fi
