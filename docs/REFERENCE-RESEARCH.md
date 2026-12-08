# Reference project research (QUEST-0004)

Researched 2026-12-07. Each repository was shallow-cloned outside this repo and read; none of their scripts or builds was run. **VERIFIED in source** = read at the pinned SHA. **REPORTED** = README, doc or issue claim, not tested by us. No code from these projects is included in LivingFrame; everything here is an independent implementation.

## Summary

| Project | Pinned revision (commit date) | License | Relevance |
|---|---|---|---|
| [rfsmason/immich-tv-for-samsung](https://github.com/rfsmason/immich-tv-for-samsung) | `91857d253f91f20ca3ae6cf48d49c1d9a750da17` (2026-12-01) | MIT | **High**: fullscreen ambient viewer, lifecycle, screensaver, CLI deploy runbook |
| [jellyfin/jellyfin-tizen](https://github.com/jellyfin/jellyfin-tizen) | `31408c121e34e73c9f50c4e201c05e95140675df` (2025-10-24) | MPL-2.0 | Medium: build recipe, key registration, 4K panel detection |
| [gardner/install-wgt-tizen](https://github.com/gardner/install-wgt-tizen) | `23af1cfb43ad74938fe47c9fb2f92f3b77e8e096` (2025-08-26) | **None** | Medium for QUEST-0002 troubleshooting; Docker installer only |
| [WB2024/SAWSUBE](https://github.com/WB2024/SAWSUBE) | `db3d943dbad8803deaedcd8c5b5644995302debf` (2026-04-27) | **None** ("personal use") | Low for the WGT; external Art Mode control over the LAN |

### License caveats

- **MIT (Immich TV):** reuse allowed with copyright and permission notice retained. We still implement independently by default; owner approval is needed before copying anything.
- **MPL-2.0 (Jellyfin):** file-level copyleft. A copied or modified file stays MPL and its source must be offered. Do not copy files; reimplement patterns.
- **No license (gardner, SAWSUBE):** all rights reserved by default. Reference only; copy nothing. SAWSUBE's dependency `samsungtvws` was not reviewed.

## 1. immich-tv-for-samsung (MIT)

TypeScript photo viewer with an ambient mode, targeting Tizen 5.0 / Chromium 63, bundled with esbuild.

- **Toolchain (VERIFIED):** Tizen Studio CLI paths (`~/tizen-studio/tools/ide/bin/tizen`, `~/tizen-studio/tools/sdb`), overridable via env. Skips `tizen build-web` because it crashes with `NoClassDefFoundError` on CLI-only installs (`scripts/package-tizen.mjs:127-131`). It stages a whitelist of files into `.buildResult` and runs `tizen package -t wgt -s <profile> -o <dir> -- <dir>`. Deploy (`scripts/deploy-tizen.mjs:55-67`): `sdb kill-server`, `sdb start-server`, `sdb connect <ip:26101>`, `sdb devices`, `tizen install-permit -t <target>`, `tizen install -t <target> --name <wgt> -- .`, `tizen run -t <target> -p <appid>`. Note: `-t` takes the friendly name from `sdb devices`, not `host:port`. Machine settings live in a git-ignored `.env.tizen`.
- **Pinned tools (REPORTED, `docs/toolchain.md`):** Tizen CLI 2.5.25, sdb 4.2.36, TV Extensions 10.0.0, cert-add-on 2.0.75. These match our install, apart from the certificate add-on, which we don't have.
- **config.xml (VERIFIED):** `required_version="5.0"`, `tizen:profile name="tv-samsung"`, privileges `internet` and `tv.inputdevice`, `pointing-device-support="disable"`, `viewmodes="maximized"`. No screensaver metadata key.
- **Lifecycle (VERIFIED):** `visibilitychange` with `document.hidden` (JS is paused while hidden); exit via `tizen.application.getCurrentApplication().exit()`; Back = 10009; optional media keys registered one by one with `tizen.tvinputdevice.registerKey` inside try/catch.
- **Screensaver (VERIFIED):** `webapis.appcommon.setScreenSaver(SCREEN_SAVER_OFF|ON)` with reference counting, a no-op without `webapis`; requires `$WEBAPIS/webapis/webapis.js`. ADR 0019 notes no privilege is listed for it.
- **Keep-awake (VERIFIED in source; effect REPORTED):** a muted, looping, tiny black H.264 video behind the photos, because `setScreenSaver` reportedly does not stop the OLED burn-in saver (issue #15, S90F).
- **Video:** HTML5 `<video>` only; no AVPlay. **4K / Art Mode:** none (1920x1080 layout).
- **Device evidence (REPORTED):** QE55Q950RBTXXU (2019, Tizen 5.0); not tested on a Frame.

## 2. jellyfin-tizen (MPL-2.0)

A wrapper around `jellyfin-web` with a `tizen.js` adapter.

- **Toolchain (REPORTED, README):** Tizen Studio 4.6+ IDE or CLI. `tizen build-web -e ...` then `tizen package -t wgt -o . -- .buildResult` (active profile); `sdb connect`, `tizen install-permit -t <target>`, `tizen install -n Jellyfin.wgt -t <target>`. README:23: "If you have installation problems with the Tizen certificate, try creating a Samsung certificate."
- **config.xml (VERIFIED):** `required_version="2.3"`, profile `tv` (legacy), privileges `productinfo` and `tv.inputdevice`, metadata `base_screen_resolution=fullscreen`, `hwkey-event="enable"`.
- **Keys (VERIFIED, `tizen.js:182-201`):** registers media keys on load; toggles `MediaPlayPause` per route. No `visibilitychange`, AVPlay or `setScreenSaver` in this repo.
- **4K (VERIFIED, `tizen.js:56-72`):** reads `tizen.systeminfo` DISPLAY, then scales by `webapis.productinfo.isUdPanelSupported()` / `is8KPanelSupported()`. This implies the web layer reports 1920x1080 on UHD panels, and the `productinfo` privilege is required.

## 3. install-wgt-tizen (no license)

A Docker image (`FROM vitalets/tizen-webos-sdk`) that runs `sdb connect`, optionally re-signs with a `custom` profile, and runs `tizen install`.

- Pre-install checks worth reimplementing (VERIFIED, `entrypoint.sh:128-146`): widget version must be `x.y.z` with x,y ≤ 255 and z ≤ 65535, or the install fails with `Parsing error -19`; `tizen:application` id and `required_version` must be present.
- Error table (REPORTED): `[118, -11] Author certificate not match` means uninstall first; `[118, -12] Invalid certificate chain` means a TV-specific Samsung certificate is needed.
- amd64 only; Apple Silicon needs QEMU emulation (REPORTED). **Not suitable for our arm64 Mac.** The profile password is stored in plain text, which is an anti-pattern.

## 4. SAWSUBE (no license; personal use)

A FastAPI + React LAN control centre for Frame TVs. **It controls Art Mode from outside the TV; it installs no art-display app.**

- **Art Mode (VERIFIED):** `samsungtvws` (NickWaterton fork) on WebSocket port 8002 with a token: `get_artmode`, `set_artmode`, `upload`, `select_image`, `change_matte`, slideshow. Discovery probes ports 8001/8002 `/api/v2/`. Wake-on-LAN for power. This is an unofficial, reverse-engineered API (firmware-fragile) for stills only.
- **Signing (VERIFIED):** Tizen Studio CLI `tizen certificate` / `security-profiles add` (author only), `tizen package`, `tizen install`.
- **Device evidence (REPORTED):** LS03A/B/C/D Frames; "Tizen 7.0 (2022 model) verified"; 2022+ / Tizen 7 TVs need a DUID-tied Samsung certificate; some routers block port 8002.
- **Excluded by our charter:** debloat (`tizen uninstall` of system packages, `sdb shell 0 pkgcmd -u`), TizenBrew/TizenTube. Never touch `org.tizen.art-app`, `com.samsung.tv.coba.art` or the ambient packages.

## Cross-cutting findings

1. Use profile `tv-samsung` (Immich, Samsung docs); the SDK templates still use `tv`, which remains the fallback if install rejects it (**UNVERIFIED**).
2. No reference uses a config.xml screensaver key. The only evidenced mechanism is runtime `webapis.appcommon.setScreenSaver`, and its effect on a Frame is **UNVERIFIED**.
3. All sources agree (REPORTED) that recent TVs, including current Frames, need a **Samsung** certificate profile containing the TV's DUID, plus `tizen install-permit`.
4. `tizen build-web` is unreliable on CLI-only installs (REPORTED by Immich; **VERIFIED locally**: it crashes with our CLI 2.5.25).
5. No reference uses AVPlay; HTML5 `<video loop muted>` is evidenced on Tizen 5. AVPlay looping is untested everywhere.
6. No reference uses the VS Code extension toolchain; we record ours in [TOOLCHAIN.md](TOOLCHAIN.md).
7. Open gaps no reference covers: a third-party WGT running on a Frame (whether Art Mode or the screensaver interrupts it), AVPlay looping, 4K video in a WGT on a Frame.

## Recommendations

| Recommendation | Quest | State |
|---|---|---|
| Stage-and-package script avoiding `build-web`; machine values in git-ignored `.env.tizen`; record pinned tool versions | 0001 | Done (`scripts/package.sh`, `docs/TOOLCHAIN.md`) |
| Pre-flight config.xml checks (version format, package/app ID, required_version) | 0001 | Done (`scripts/check.mjs`) |
| config.xml: `tv-samsung`, `tv.inputdevice`, `productinfo`, `$WEBAPIS/webapis/webapis.js`, provisional `required_version` | 0001 | Done (provisional 5.5) |
| Samsung certificate with the TV's DUID; `install-permit` before install; use the failure-code table | 0002 | Owner action |
| Deploy sequence `sdb connect` → `sdb devices` → `install-permit` → `install` → `run`; restart the sdb server on hangs | 0002 | Scripted (`scripts/deploy.sh`), untested on TV |
| Lifecycle layer: `visibilitychange` + `exit()`, Back 10009, best-effort `registerKey` | 0001/0003 | Diagnostic logs events; full layer in 0003 |
| Screensaver: reference-counted `setScreenSaver(OFF)` while art is visible, `ON` when hidden; keep-awake video fallback | 0003 | Diagnostic exposes manual UP/DOWN toggle |
| 4K: `productinfo.isUdPanelSupported()` + DISPLAY; expect a 1920x1080 CSS viewport | 0003 | Probed by diagnostic |
| Looping: test HTML5 `<video loop muted>` first; AVPlay `setLooping` / `setSeamlessLooping` as experiments | 0003 | Not started |
| SAWSUBE-style external Art Mode control: out of scope for the WGT; possible future companion; no debloat | — | Excluded |
