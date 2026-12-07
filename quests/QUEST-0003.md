# QUEST-0003 — Remote launch and playback validation

Status: Ready (QUEST-0002 complete pending review). Known from diagnostic: AVPlay present, setSeamlessLooping absent on Tizen 5.5, setScreenSaver calls succeed.

Test ordinary paired LAN launch separate from SDK launch, HDMI return and reboot persistence; coordinate driver-session test through private driver handoff. Test generated 4K AVC/HEVC, AVPlay versus HTML video loop gap, mute, screensaver, storage, foreground lifecycle and public sensor/picture APIs. Do not assume commercial signage looping APIs exist. Record methods, measured results, unsupported features and fallback. No production integration until ordinary LAN launch/exit proven.

Acceptance: physical evidence for each capability or explicit unsupported/unverified status; report go/no-go recommendation.
