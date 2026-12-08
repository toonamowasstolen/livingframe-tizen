#!/usr/bin/env bash
# Connect to the TV in Developer Mode, install the signed WGT and launch it.
# Requires in .env.tizen: TIZEN_TV_HOST (TV address, port 26101) and TIZEN_PROFILE.
# TIZEN_TARGET (the name shown by `sdb devices`) is detected if not set.
#
# Usage: scripts/deploy.sh [--no-run]
. "$(dirname "$0")/env.sh"

require_tool "$TIZEN_CLI" "Tizen CLI" TIZEN_CLI
require_tool "$SDB_CLI" "sdb" SDB_CLI

if [ -z "${TIZEN_TV_HOST:-}" ]; then
  echo "error: set TIZEN_TV_HOST (e.g. <tv-address>:26101) in .env.tizen" >&2
  exit 2
fi

WGT="$(wgt_path)"
if [ ! -f "$WGT" ]; then
  echo "error: $WGT not found; run scripts/package.sh first" >&2
  exit 3
fi

"$SDB_CLI" connect "$TIZEN_TV_HOST"
"$SDB_CLI" devices

if [ -z "${TIZEN_TARGET:-}" ]; then
  # `tizen -t` expects the friendly target name (third column of `sdb devices`), not host:port.
  TIZEN_TARGET="$("$SDB_CLI" devices | awk -v h="$TIZEN_TV_HOST" '$1==h {print $3}' | head -1)"
fi
if [ -z "$TIZEN_TARGET" ]; then
  echo "error: TV $TIZEN_TV_HOST not listed by sdb devices; check Developer Mode host IP and network" >&2
  exit 4
fi
echo "Target: $TIZEN_TARGET"

# Push the profile's device permission to the TV (needed once per certificate profile).
"$TIZEN_CLI" install-permit -t "$TIZEN_TARGET"

"$TIZEN_CLI" install -n "$(basename "$WGT")" -t "$TIZEN_TARGET" -- "$(dirname "$WGT")"

if [ "${1:-}" != "--no-run" ]; then
  "$TIZEN_CLI" run -p "$(app_id)" -t "$TIZEN_TARGET"
fi
