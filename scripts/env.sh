#!/usr/bin/env bash
# Shared environment for LivingFrame scripts. Sourced, not executed.
# Machine-specific values live in .env.tizen (git-ignored). See .env.example.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ -f "$REPO_ROOT/.env.tizen" ]; then
  # shellcheck disable=SC1091
  . "$REPO_ROOT/.env.tizen"
fi

# Default locations installed by the VS Code Tizen extension (Baseline SDK, macOS/Linux).
TIZEN_SDK_HOME="${TIZEN_SDK_HOME:-$HOME/.tizen-extension-platform/server/sdktools/data}"
TIZEN_CLI="${TIZEN_CLI:-$TIZEN_SDK_HOME/tools/ide/bin/tizen}"
SDB_CLI="${SDB_CLI:-$TIZEN_SDK_HOME/tools/sdb}"

APP_DIR="$REPO_ROOT/app"
STAGE_DIR="$REPO_ROOT/build/stage"
DIST_DIR="$REPO_ROOT/dist"

require_tool() {
  if [ ! -x "$1" ]; then
    echo "error: $2 not found at $1 (set ${3} in .env.tizen)" >&2
    exit 2
  fi
}

app_version() {
  sed -n 's/.*<widget [^>]*version="\([^"]*\)".*/\1/p' "$APP_DIR/config.xml" | head -1
}

app_id() {
  sed -n 's/.*<tizen:application [^>]*id="\([^"]*\)".*/\1/p' "$APP_DIR/config.xml" | head -1
}

wgt_path() {
  echo "$DIST_DIR/LivingFrameDiag-$(app_version).wgt"
}
