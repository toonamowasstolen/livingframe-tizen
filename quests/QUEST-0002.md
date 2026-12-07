# QUEST-0002 — Physical TV signing and deployment

Status: **Ready for owner**. Unblocked by QUEST-0001; needs owner TV access, Samsung-account sign-in and Samsung Certificate Extension install. Step list: [docs/TOOLCHAIN.md](../docs/TOOLCHAIN.md#one-time-owner-setup-for-tv-signing-quest-0002).

Collect model/firmware (no unique IDs committed); enable Developer Mode with owner, connect via SDB, create Samsung TV signing profile with target DUID locally, install signed diagnostic WGT and launch via TV UI. Verify app version and runtime; document repeatable deployment and negative results. Never commit credentials/certificates/DUID/IP. Do not update firmware or use privileged modifications.

Acceptance: actual stock TV installation and foreground launch confirmed, or exact blocker and evidence documented. Record sanitized model/firmware/runtime and owner steps.

## Progress (2026-12-07)

**VERIFIED on TV (sdb connection only; nothing installed yet)**
- Stock test TV: Samsung Frame **QN75LS03TAFXZA** (2020 Frame, 75"). `sdb capability`: `platform_version:5.5`, `profile_name:tv`, `can_launch:tv-samsung`, `cpu_arch:armv7`, `sdbd_rootperm:disabled`, `intershell_support:disabled`, sdbd 2.2.31. Firmware version not yet recorded.
- Developer Mode enabled with the Mac's routed interface address as Host PC IP. `sdb connect <tv>:26101` succeeds, and VS Code Remote Device Manager connects.
- **Lesson:** after enabling Developer Mode or changing the host IP, port 26101 stayed closed (connection failed) until the TV was **unplugged for about 30 s**. A remote power press on a Frame only toggles Art Mode. The host IP must be the Mac interface that actually routes to the TV (check with `route -n get <tv>`); this Mac has several addresses.

**Remaining:** install Samsung Certificate Extension, create a Samsung profile with this TV's DUID (owner sign-in), then package, install, launch from the TV UI and record firmware.

## Signed install (2026-12-07)

**VERIFIED on TV**
- Samsung certificate profile created by the owner through the VS Code Tizen extension 10.4.13 "Tizen: Create Certificate" (built-in Samsung certificate support; no separate certificate-extension install was needed). Public privilege, with this TV's DUID entered individually; the DUID was read with `sdb shell 0 getduid` and is not recorded here. The CLI sees it via `tizen security-profiles list` as the active profile; the certificates are stored outside the repo.
- `scripts/package.sh` → signed `LivingFrameDiag-0.1.0.wgt`. `scripts/deploy.sh` → `install-permit`, `tizen install` ("install completed", about 2.4 s), `tizen run` ("successfully launched").

**Pending owner confirmation:** launch from the TV's Apps UI (not SDK), on-screen model/firmware/runtime readout, BACK exit.
