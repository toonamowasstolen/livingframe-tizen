# LivingFrame Tizen — session handoffs

Append dated entries with sender, quest, branch/commit/PR, work done, commands/tests, evidence, blockers, decisions and next action. Never include secrets, device identifiers, private addresses or raw logs. Private driver integration coordination remains in tc-samsung-tv/docs/livingframe-handoff.md.

## 2026-12-07 — ChatGPT → local Claude Code
Owner reports Samsung developer account and SDK installed successfully in an empty local folder. Repository charter and quests created; no application implementation, build, signing or TV test yet. Start QUEST-0001; QUEST-0004 may be researched separately. Do not start full server or driver integration. Record actual toolchain and scaffold, then report physical steps needed for QUEST-0002.

## 2026-12-07 — Claude Code (primary dev session) → owner / next session
Quests: QUEST-0001, QUEST-0004. Branch `quest/0001-0004-toolchain-scaffold-research`; PR linked from the quest ledger once it is opened.

**Work done:** inspected the installed toolchain (no reinstall); added the diagnostic app `app/` (`sSGrLHSKsI.LivingFrameDiag` v0.1.0, `tv-samsung`, provisional `required_version` 5.5); added `scripts/check.mjs`, `scripts/package.sh`, `scripts/deploy.sh`, `.env.example`; wrote `docs/TOOLCHAIN.md` and `docs/REFERENCE-RESEARCH.md`; updated README, quests and ledger.

**Tests (VERIFIED locally):** `node scripts/check.mjs` passes (SDK schema valid), and its negative tests fail as expected; `scripts/package.sh --emulator` builds a 7-file WGT; the signed build refuses without a profile; headless Chrome renders the page with graceful "unsupported" probes; `sdb devices` runs (no device). **Nothing has been tested on a TV.**

**Findings:** Tizen CLI 2.5.25 and sdb 4.2.36 under `$HOME/.tizen-extension-platform/server/sdktools/data`; `tizen build-web` and `tizen list` crash (`NoClassDefFoundError`); `tizen package` without a profile signs emulator-only; the CLI and the TV extension use separate, empty `profiles.xml` stores; the TV emulator is x86_64-only.

**Blockers:** Samsung Certificate Extension (≥ 2.0.73) is not installed, and no Samsung signing profile exists. That needs owner Samsung-account sign-in and the TV's DUID, so a TV-installable WGT cannot be produced yet.

**Decisions:** independent implementation (no upstream code copied); `tv-samsung` profile with `tv` as fallback; package via a staged copy instead of `build-web`; ES5 JavaScript; Frame-remote keys (BACK/OK/UP/DOWN) rather than number keys.

**Next action (owner, QUEST-0002):** follow docs/TOOLCHAIN.md § One-time owner setup: Developer Mode with this Mac's IP and a reboot; connect the TV in VS Code; install the Samsung Certificate Extension; create the Samsung certificate profile with the TV's DUID; set `.env.tizen`; then the dev session runs `scripts/package.sh && scripts/deploy.sh` and records model/firmware/runtime.

## 2026-12-07 (later) — Claude Code, QUEST-0002 progress
The owner enabled Developer Mode; the connection failed until the TV was unplugged for about 30 s, after which sdb and VS Code both connect. Test TV: QN75LS03TAFXZA (2020 Frame), Tizen platform 5.5, `can_launch:tv-samsung`, armv7, no root. `required_version` 5.5 is now confirmed. Next: owner installs the Samsung Certificate Extension and creates a Samsung profile with this TV's DUID; then package, deploy and launch from the TV UI.

## 2026-12-07 (later) — Claude Code, QUEST-0002 signed install
The owner created the Samsung profile `livingframe` with the extension's built-in "Tizen: Create Certificate" (no separate certificate extension needed). `scripts/package.sh && scripts/deploy.sh` installed and launched `sSGrLHSKsI.LivingFrameDiag` 0.1.0 on the test Frame (VERIFIED on TV via the SDK). Next: owner launches it from the Apps UI, reads back model/firmware/runtime, and tests BACK exit; then QUEST-0003.

## 2026-12-07 (later) — Claude Code, diagnostic readout
On-screen results recorded in QUEST-0002: LS03T `20_NIKEM_FRAME`, firmware T-NKMAKUC-2743.0, Tizen 5.5, Chromium 69, 1920x1080 viewport on a UHD panel, H.264/HEVC reported playable, AVPlay present without setSeamlessLooping, setScreenSaver calls succeed, systeminfo DISPLAY reports 1x1 (unreliable). Pending: Apps-UI launch and BACK exit; then QUEST-0003.

## 2026-12-07 (later) — Claude Code, QUEST-0002 complete
Owner verified BACK exit and launch from the TV Apps panel. The tile was blank with the 117x117 icon, so 0.1.1 adds a 512x423 generated icon and was reinstalled (tile pending owner check). QUEST-0003 is now Ready: ordinary LAN launch, HDMI return, reboot persistence, generated 4K AVC/HEVC loop tests (needs ffmpeg or another free generator; ffmpeg is not installed), and screensaver suppression timing.

## 2026-12-07 (later) — Claude Code, QUEST-0003 started
Installed ffmpeg 9.1 (Homebrew, owner approved). Added generated test media, Playback Lab (app v0.2.0) and `scripts/tv-remote.mjs`. VERIFIED on TV: REST POST/GET/DELETE on :8001 `/api/v2/applications/<appId>` launches (from HDMI), reports status and closes the app without pairing; a paired 8002 KEY_RETURN exits it. WebSocket `ed.apps.launch` and `ed.installedApp.get` do nothing on this firmware. These results matter for the private driver integration handoff. Next: HDMI-return observation, reboot persistence, Playback Lab runs.

## 2026-12-07 (later) — Claude Code, QUEST-0003 launch/exit matrix
Owner-observed: REST launch works from HDMI 4 and from the Home/TV Plus page; status is accurate; app exit lands on SmartThings Home over Samsung TV Plus, not the prior HDMI input; `KEY_HDMI4` over the remote WebSocket does nothing. Driver integration must restore the input itself (raise in private driver handoff). Next: reboot persistence, Playback Lab.
