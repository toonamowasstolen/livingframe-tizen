#!/usr/bin/env bash
# Stage app/ and package it as a signed WGT with the installed Tizen CLI.
#
# Usage: scripts/package.sh            # signs with TIZEN_PROFILE from .env.tizen
#        scripts/package.sh --emulator # no profile: SDK default cert, emulator-only (cannot install on a TV)
#
# `tizen build-web` is intentionally not used: with CLI 2.5.25 from the VS Code extension it fails with
# NoClassDefFoundError (org.tizen.web.common.WebConstant). `tizen package` also writes signature files
# into its input directory, so we package a staged copy, never app/ itself.
. "$(dirname "$0")/env.sh"

EMULATOR_ONLY=0
if [ "${1:-}" = "--emulator" ]; then EMULATOR_ONLY=1; fi

require_tool "$TIZEN_CLI" "Tizen CLI" TIZEN_CLI

node "$REPO_ROOT/scripts/check.mjs"

rm -rf "$STAGE_DIR"
mkdir -p "$STAGE_DIR" "$DIST_DIR"
# Whitelist of runtime files only.
cp "$APP_DIR/config.xml" "$APP_DIR/index.html" "$APP_DIR/icon.png" "$STAGE_DIR/"
cp -R "$APP_DIR/css" "$APP_DIR/js" "$STAGE_DIR/"
if [ -d "$APP_DIR/media" ]; then
  cp -R "$APP_DIR/media" "$STAGE_DIR/"
else
  echo "warning: app/media missing; Playback Lab tests will fail. Run scripts/make-media.sh" >&2
fi

# Development-only media server for Playback Lab HTTP tests (LF_DEV_MEDIA_BASE in .env.tizen). The address is
# written only into the staged build, never into app/ or Git.
if [ -n "${LF_DEV_MEDIA_BASE:-}" ]; then
  printf 'window.LF_DEV = { mediaBase: %s };\n' "\"$LF_DEV_MEDIA_BASE\"" > "$STAGE_DIR/js/devconfig.js"
  echo "Dev media base configured for this build."
fi

OUT_TMP="$REPO_ROOT/build/out"
rm -rf "$OUT_TMP"
mkdir -p "$OUT_TMP"

if [ "$EMULATOR_ONLY" = 1 ]; then
  echo "Packaging with SDK default certificate (emulator only)."
  "$TIZEN_CLI" package -t wgt -o "$OUT_TMP" -- "$STAGE_DIR"
else
  if [ -z "${TIZEN_PROFILE:-}" ]; then
    echo "error: TIZEN_PROFILE is not set. Create a Samsung certificate profile (see docs/TOOLCHAIN.md)," >&2
    echo "       put its name in .env.tizen, or use --emulator for an emulator-only build." >&2
    exit 3
  fi
  echo "Packaging with security profile '$TIZEN_PROFILE'."
  "$TIZEN_CLI" package -t wgt -s "$TIZEN_PROFILE" -o "$OUT_TMP" -- "$STAGE_DIR"
fi

BUILT="$(find "$OUT_TMP" -maxdepth 1 -name '*.wgt' | head -1)"
if [ -z "$BUILT" ]; then
  echo "error: no .wgt produced" >&2
  exit 4
fi
mv "$BUILT" "$(wgt_path)"
echo "Built: $(wgt_path)"
unzip -l "$(wgt_path)"
