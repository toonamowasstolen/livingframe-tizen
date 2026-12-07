# QUEST-0004 — Reference research

Status: **Complete pending PR review** (2026-12-07). See [docs/REFERENCE-RESEARCH.md](../docs/REFERENCE-RESEARCH.md).

Study projects listed in README (Immich TV, SAWSUBE, Jellyfin Tizen, generic WGT installer). Record exact upstream URLs, revision/date, license, relevant files/approach, model-specific evidence, limitations and applicability in docs/REFERENCE-RESEARCH.md. Prioritize toolchain/deployment, launch, foreground lifecycle, looping, screensaver and 4K. Separate reported from locally verified. No code copying unless license reviewed and owner approves; independent implementation by default. No paid services.

Acceptance: concise comparison and concrete recommendations linked to quests, with citations and license caveats.

## Results (2026-12-07)

All four projects were read at pinned SHAs. Licenses: Immich TV is MIT; Jellyfin Tizen is MPL-2.0; install-wgt-tizen and SAWSUBE have **no license** (reference only). No upstream code was copied; the diagnostic app and scripts are independent implementations. Key takeaways: avoid `tizen build-web`; Samsung DUID certificate plus `install-permit`; `setScreenSaver` at runtime (no config key evidenced); `productinfo` for UHD detection; HTML5 video loop first, AVPlay experimental; SAWSUBE's external Art Mode WebSocket API and debloat features are out of scope.
