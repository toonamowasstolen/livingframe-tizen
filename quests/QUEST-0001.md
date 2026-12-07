# QUEST-0001 — Local toolchain and diagnostic scaffold

Status: Ready. Owner reports SDK installed on local PC.

Inspect OS, VS Code Tizen extensions, SDK path, installed TV package, CLI and SDB availability using local commands and official documentation. Do not reinstall a working SDK. Create minimal standard Tizen TV web project under app/ with stable generated package/application IDs (not placeholders), config.xml, fullscreen diagnostic UI showing app version and runtime capabilities with graceful unsupported/error results, and no network dependency. Choose conservative required_version based on documented target and flag provisional until stock TV discovered. Use generated test assets only. Document reproducible build/sign/deploy commands based on actual installed tools; signing profile is local, not committed. Add safe ignore rules and simple checks for manifest and JS. Do not claim signed build or install unless actually performed. No driver/server work.

Acceptance: tool versions and commands recorded; project builds unsigned or signed if authorized profile exists, or exact blocker documented; checks run; README updated; PR with evidence. Report what owner needs for QUEST-0002. No TV actions without owner selecting target.
