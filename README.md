# LivingFrame Tizen

Experimental Samsung TV web application for local static and animated artwork. First milestone: a signed diagnostic WGT installed on a stock Samsung Frame. No purchases or paid services for proof of concept.

## Official development references
- https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode-extension-new.html
- https://github.com/Samsung/tizen-docs/blob/master/docs/sdk-tools/baseline-sdk/setup/install-sdk.md
- https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html
- https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html
- https://developer.samsung.com/smarttv/develop/api-references/samsung-product-api-references/avplay-api.html

Use the supported VS Code Tizen extension (tizen.vscode-tizen-csharp) and auxiliary Tizen TV extension (publisher samsungtvsdk). Tizen Studio is retired; do not install it. Let the extension install the Baseline SDK, then use Packages > Advanced for the TV extension and Tizen: Install Tizen CLI. Verify Samsung TV signing/certificate support in the installed toolchain; older Samsung Certificate Extension versions below 2.0.73 cannot create certificates after September 2025. Current references: https://github.com/Samsung/tizen-docs/blob/master/docs/sdk-tools/baseline-sdk/setup/install-sdk.md and https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode-extension-new.html. Some older Samsung TV guides still describe the retired IDE. Samsung account, author/distributor certificate and target DUID required. Enable Developer Mode in Apps (12345, host IP, reboot), connect via sdb, permit installation, build and sign WGT, install. Local development has no documented paid membership requirement; commercial distribution costs/policy remain unverified. Do not update firmware solely for testing without owner approval. Never commit signing material, DUIDs, tokens or private network details.

## Reference projects (research only)
- https://github.com/rfsmason/immich-tv-for-samsung — fullscreen viewer, ambient mode, lifecycle, older Tizen support.
- https://github.com/jellyfin/jellyfin-tizen — WGT build/sign/install and media playback.
- https://github.com/gardner/install-wgt-tizen — Docker deployment workflow.
- https://github.com/WB2024/SAWSUBE — native Art Mode controls and app management; do not use debloat or privileged modifications.
Review upstream licenses and pin revisions before any reuse; independent implementation by default.

## Diagnostic acceptance
Record stock test TV model, firmware and runtime (no unique identifiers). Install minimal WGT, verify launch from TV UI and ordinary LAN control separately, then test foreground lifecycle, HDMI return, 4K H.264/HEVC, loop gap, mute, screensaver, cache/storage, available public sensor/picture APIs and reboot persistence. AVPlay setLooping is documented for B2B; setSeamlessLooping starts at API 10.0 and local files only. Test HTML video loop and AVPlay restart instead of assuming support. Use generated test media, no paid art. Report evidence, negative results and blockers. No production integration until launch and exit are demonstrated.

This repository is public: keep private integration details and device-specific logs out of it. No app has been built or installed yet.
