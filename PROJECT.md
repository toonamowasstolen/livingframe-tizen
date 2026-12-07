# LivingFrame — engineering development charter (EDC)

Status: active discovery; budget $0 incremental without approval.

Goal: signed Tizen web application for local static/animated art, independent of Control4, with optional Room Off integration through tc-samsung-tv and media hosted by livingframe-server on Unraid. Primary hardware: stock Frame with matching panel/One Connect, model and firmware pending. Hybrid Frame is secondary only. Owner reports Samsung account created and VS Code SDK installation successful; exact installed CLI, signing and device connection not yet verified. TV SDK 10.0 selected in prior discussion; verify installed package. No Tizen Studio or WASM required for initial work.

## Repositories
- livingframe-tizen: TV app, diagnostics, build/deploy scripts, public-safe documentation.
- livingframe-server: Docker service; separate implementation, gated by TV viability.
- tc-samsung-tv: driver and private authoritative integration handoff; do not duplicate private design here.

## Gates
1. Confirm SDK CLI, stock TV model/runtime, developer mode, Samsung certificate and local deployment.
2. Minimal diagnostic WGT installed and launched from TV UI; test ordinary LAN launch separately, HDMI return, reboot persistence.
3. Test 4K AVC/HEVC, loop gap, mute, foreground lifecycle, screensaver, storage and public sensor/picture APIs.
4. Agree versioned client/server/driver contract privately, then build MVP. No commercial distribution claims before validation.

## Engineering rules
Use generated/authorized media, no purchases. Prefer lightweight HTML/CSS/JS, native AVPlay and standard APIs. No speculative implementation of undocumented TV features. Keep SDK outside the repo; never commit keys, certificates or raw logs. No firmware/service menu changes. Each quest has acceptance, evidence and explicit status. Review reference licenses and pin revisions before reuse. No store release implied.
