# Toolchain and build/sign/deploy workflow

Recorded 2026-12-07 on the primary development Mac (QUEST-0001). Status labels: **VERIFIED locally**, **VERIFIED on TV**, **REPORTED**, **UNVERIFIED**.

## Installed environment (VERIFIED locally)

| Component | Version / location |
|---|---|
| Host | macOS 26.5.1, Apple Silicon (arm64) |
| VS Code Tizen extension | `tizen.vscode-tizen-csharp` 10.4.13 |
| Tizen TV extension | `tizensdk.tizentv` 1.3.3 (source: github.com/samsung/vscode-extension-tizentv) |
| Baseline SDK root | `$HOME/.tizen-extension-platform/server/sdktools/data` (`sdk.version`: `TIZEN_SDK_VERSION=10.0`) |
| SDK data | `$HOME/.tizen-extension-platform/server/sdktools/sdk-data` (security profiles: `profile/profiles.xml`) |
| Tizen CLI | `tools/ide/bin/tizen`, `tizen version` → **Tizen CLI 2.5.25** (packages new-native-cli/new-common-cli 2.5.107) |
| sdb | `tools/sdb`, `sdb version` → **4.2.36** |
| TV platform | `platforms/tizen-10.0/tv-samsung` (TV-SAMSUNG-Public-* 10.0.0, tv-samsung-public-webapp-ext-eplugin 10.0.1); 2.4–9.0 TV platform folders also present |
| Certificate tools | certificate-manager 10.1.5, certificate-generator 0.1.5 (Tizen certificates only) |
| Java / Node | Temurin OpenJDK 21.0.7 (system), Node 24.15.0 |
| TV emulator | tv-samsung-public-emulator-image-x86-64 10.0.6 installed; binaries are x86_64 (Intel/HAXM). Not attempted on Apple Silicon: **UNVERIFIED / likely unusable**. |

**Not installed: Samsung Certificate Extension.** It is absent from the SDK install log, the Certificate Manager has no Samsung plugin, and the Tizen TV extension 1.3.3 Certificate Manager only offers "Create Profile (Tizen)". Samsung publishes it separately as `tizen-certificate-extension_<ver>.zip` at https://download.tizen.org/sdk/extensions/ (latest listed: 2.0.75; README notes versions below 2.0.73 cannot create certificates after September 2025, REPORTED). `tizen security-profiles list` shows **no profiles**.

**Two separate profile stores exist (VERIFIED locally, both empty):** the Tizen CLI reads `sdk-data/profile/profiles.xml`; the Tizen TV extension 1.3.3 reads `$HOME/tizen-studio-data/vscode-tizentv/resource/profiles.xml`. A profile created through one UI may not be visible to the other, so after creating the Samsung profile, confirm it with `tizen security-profiles list` before using `scripts/package.sh`. If it only appears in the TV extension, either build with "Tizen TV: Build Signed Package" or add it to the CLI with `tizen security-profiles add` (see `tizen security-profiles add --help`); never commit either file.

## CLI behaviour observed (VERIFIED locally)

- `tizen build-web` → crashes: `NoClassDefFoundError: org/tizen/web/common/WebConstant`. `tizen list web-project` also crashes (`TizenModelFactory`). The same failure is reported by immich-tv-for-samsung for CLI-only installs. **Do not use `build-web`.**
- `tizen package -t wgt -o <out> -- <dir>` works. With no `-s` and no active profile it signs with the SDK default developer certificate and prints `WARNING: Default profile is used for sign. This signed package is valid for emulator test only.` Such a WGT cannot be installed on a retail TV.
- `tizen package` writes `author-signature.xml`, `signature1.xml` and `.manifest.tmp` into its **input** directory, so `scripts/package.sh` packages a staged copy (`build/stage`), never `app/`.
- Output file is named after `<name>` in config.xml; the script renames it to `dist/LivingFrameDiag-<version>.wgt`.
- `sdb devices` starts the sdb server on port 26099 and lists no devices (no TV connected).
- `package-manager-cli.bin show-pkgs` fails with `** Error ** null`; use the VS Code Tizen extension's Packages view instead.

## Repository workflow

```sh
node scripts/check.mjs          # static checks (config.xml rules + SDK schema, ES5 JS, missing refs, no secrets in app/)
scripts/package.sh --emulator   # pipeline test: emulator-only signature, no profile needed
scripts/package.sh              # real build: signs with TIZEN_PROFILE from .env.tizen
scripts/deploy.sh               # sdb connect, install-permit, install, run (needs TIZEN_TV_HOST, TIZEN_PROFILE)
```

Copy `.env.example` to `.env.tizen` (git-ignored) for machine-specific values. `build/` and `dist/` are git-ignored. The SDK path defaults to the VS Code extension location and can be overridden with `TIZEN_SDK_HOME`, `TIZEN_CLI`, `SDB_CLI`.

Underlying commands (from installed CLI help; deployment commands **UNVERIFIED on TV**):

```sh
tizen package -t wgt -s "$TIZEN_PROFILE" -o build/out -- build/stage
sdb connect "$TIZEN_TV_HOST"            # <tv-address>:26101
sdb devices                             # third column = target name for -t
tizen install-permit -t "$TIZEN_TARGET"
tizen install -n LivingFrameDiag-0.1.0.wgt -t "$TIZEN_TARGET" -- dist
tizen run -p sSGrLHSKsI.LivingFrameDiag -t "$TIZEN_TARGET"
```

## One-time owner setup for TV signing (QUEST-0002)

Based on Samsung's VS Code docs (developer.samsung.com/smarttv/develop/tools/additional-tools/vscode/creating-certificates.html and connecting-to-tv-device.html); exact UI labels **UNVERIFIED** in this install.

1. **TV Developer Mode:** Smart Hub → Apps → App Settings (or the Apps panel), enter `12345`, switch Developer mode On, enter this Mac's LAN IP, OK, then **unplug the TV for about 30 s** (VERIFIED: a remote power press on a Frame only toggles Art Mode, and port 26101 stayed closed until a full power-cycle). Use the Mac interface that routes to the TV (`route -n get <tv-address>`) as the host IP. "Develop Mode" should appear at the top of Apps.
2. **Record (privately, not in Git)** the TV's address and model/firmware (Settings → Support → About This TV).
3. **Connect:** in VS Code, Tizen extension → Actions → Connect Device → Remote Devices → + Create Custom Connection (TV address, port 26101) → Connect. Or run `sdb connect <tv-address>:26101`. Accept any prompt on the TV.
4. **(VERIFIED 2026-12-07: not needed with extension 10.4.13, because "Tizen: Create Certificate" offers Samsung certificates directly; skip this step unless that option is missing.)** **Install the Samsung Certificate Extension** (2.0.73 or newer, ideally 2.0.75) through the Tizen extension's Packages → Advanced / extension packages, or by adding the zip as an extra repository. The CLI route documented by Samsung is `package-manager-cli extra --add -n <name> -f <zip>`, but this install's package-manager CLI fails (above), so the VS Code UI is preferred.
5. **Create a Samsung certificate profile:** Command Palette → `Tizen: Create Certificate` (or Tizen activity bar → Actions → Create Certificate). Read the TV DUID with `sdb -s <tv>:26101 shell 0 getduid` and add it individually → profile name → Create Samsung Certificate → author details → Samsung Developer account sign-in → distributor privilege **Public** → tick the connected TV's DUID → Create. The profile appears in `tizen security-profiles list`. Back up the author certificate privately (future updates must use the same author certificate).
6. Put `TIZEN_PROFILE=<profile name>` and `TIZEN_TV_HOST=<tv-address>:26101` in `.env.tizen`, then run `scripts/package.sh && scripts/deploy.sh`.

## Known failure codes (REPORTED by gardner/install-wgt-tizen README)

| Error | Likely cause |
|---|---|
| `install failed[118, -11] Author certificate not match` | Same package ID installed with a different author certificate; uninstall first. |
| `install failed[118, -12] Invalid certificate chain` | Not signed with a Samsung certificate that includes this TV's DUID. |
| `Parsing error -19` | Bad config.xml/version format (checked by `scripts/check.mjs`). |
| `1010 : App install fail` (Samsung docs) | Commonly a signing-certificate problem. |
