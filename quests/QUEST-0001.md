# QUEST-0001 — Local toolchain and diagnostic scaffold

Status: **Complete pending PR review** (2026-12-07). The signed TV build is blocked on a Samsung certificate profile, which moves to QUEST-0002.

Inspect OS, VS Code Tizen extensions, SDK path, installed TV package, CLI and SDB availability using local commands and official documentation. Do not reinstall a working SDK. Create minimal standard Tizen TV web project under app/ with stable generated package/application IDs (not placeholders), config.xml, fullscreen diagnostic UI showing app version and runtime capabilities with graceful unsupported/error results, and no network dependency. Choose conservative required_version based on documented target and flag provisional until stock TV discovered. Use generated test assets only. Document reproducible build/sign/deploy commands based on actual installed tools; signing profile is local, not committed. Add safe ignore rules and simple checks for manifest and JS. Do not claim signed build or install unless actually performed. No driver/server work.

Acceptance: tool versions and commands recorded; project builds unsigned or signed if authorized profile exists, or exact blocker documented; checks run; README updated; PR with evidence. Report what owner needs for QUEST-0002. No TV actions without owner selecting target.

## Results (2026-12-07)

Branch `quest/0001-0004-toolchain-scaffold-research`. Details: [docs/TOOLCHAIN.md](../docs/TOOLCHAIN.md).

**VERIFIED locally**
- Toolchain: macOS 26.5.1 arm64; VS Code `tizen.vscode-tizen-csharp` 10.4.13 and `tizensdk.tizentv` 1.3.3; Baseline SDK 10.0 under `$HOME/.tizen-extension-platform/server/sdktools/data`; Tizen CLI 2.5.25; sdb 4.2.36; tizen-10.0 `tv-samsung` platform (TV-SAMSUNG-Public 10.0.0). Nothing was reinstalled.
- Scaffold: `app/` with package `sSGrLHSKsI`, app ID `sSGrLHSKsI.LivingFrameDiag`, version 0.1.0, profile `tv-samsung`, privileges `tv.inputdevice` and `productinfo`. `required_version="5.5"` is **PROVISIONAL** until the Frame's Tizen version is known.
- `node scripts/check.mjs` passes, including xmllint validation against the SDK's tizen-10.0 tv-samsung `widgets.xsd`. Negative test: a bad version, package ID, version mismatch and ES2015 syntax were all reported, and the schema rejected the bad package ID.
- `scripts/package.sh --emulator` produces `dist/LivingFrameDiag-0.1.0.wgt` (7 files, signed with the SDK default certificate, emulator only).
- `scripts/package.sh` without a profile exits with a clear error (exit 3).
- Headless Chrome 158 renders the page; every TV-only probe shows "unsupported" without script errors.
- `tizen build-web` and `tizen list` crash with `NoClassDefFoundError`, so packaging uses a staged copy and `tizen package` directly.

**Blockers / UNVERIFIED**
- No signing profile exists. The Samsung Certificate Extension is not installed; Certificate Manager 10.1.5 and the TV extension 1.3.3 only create Tizen (non-Samsung) profiles. Samsung certificate creation needs owner Samsung-account sign-in and the TV's DUID (QUEST-0002).
- The TV emulator is x86_64-only, so it was not attempted on Apple Silicon.
- `scripts/deploy.sh` has not run against a device.
- `tv-samsung` versus `tv` profile acceptance on the Frame is unverified.
