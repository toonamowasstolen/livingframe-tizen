# QUEST-0002 — Physical TV signing and deployment

Status: **Ready for owner**. Unblocked by QUEST-0001; needs owner TV access, Samsung-account sign-in and Samsung Certificate Extension install. Step list: [docs/TOOLCHAIN.md](../docs/TOOLCHAIN.md#one-time-owner-setup-for-tv-signing-quest-0002).

Collect model/firmware (no unique IDs committed); enable Developer Mode with owner, connect via SDB, create Samsung TV signing profile with target DUID locally, install signed diagnostic WGT and launch via TV UI. Verify app version and runtime; document repeatable deployment and negative results. Never commit credentials/certificates/DUID/IP. Do not update firmware or use privileged modifications.

Acceptance: actual stock TV installation and foreground launch confirmed, or exact blocker and evidence documented. Record sanitized model/firmware/runtime and owner steps.
