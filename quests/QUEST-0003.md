# QUEST-0003 — Remote launch and playback validation

Status: Ready (QUEST-0002 complete pending review). Known from diagnostic: AVPlay present, setSeamlessLooping absent on Tizen 5.5, setScreenSaver calls succeed.

Test ordinary paired LAN launch separate from SDK launch, HDMI return and reboot persistence; coordinate driver-session test through private driver handoff. Test generated 4K AVC/HEVC, AVPlay versus HTML video loop gap, mute, screensaver, storage, foreground lifecycle and public sensor/picture APIs. Do not assume commercial signage looping APIs exist. Record methods, measured results, unsupported features and fallback. No production integration until ordinary LAN launch/exit proven.

Acceptance: physical evidence for each capability or explicit unsupported/unverified status; report go/no-go recommendation.

## Progress (2026-12-07)

**Tooling added:** `scripts/make-media.sh` (generated 10 s 30 fps clips: 4K H.264/HEVC light and about 25 Mbps "heavy", 1080p baseline, 440 Hz tone clip, 4K still; git-ignored, regenerate with ffmpeg); app v0.2.0 **Playback Lab** (RIGHT from the diagnostic screen: 13 tests covering HTML loop, AVPlay seek/re-prepare/native loop, mute, still with screensaver OFF or default; on-screen loop counters, wrap stall ms, decoded resolution, dropped frames; persistent launch counter); `scripts/tv-remote.mjs` (LAN control without SDK).

**Desktop sanity check (VERIFIED locally, headless Chrome 158, not TV):** HTML loop of 4K H.264 light: decoded 3840x2160, 2 loops in 24 s, wrap stall about 17 ms (one frame), BACK returns to menu.

**Ordinary LAN launch (VERIFIED on TV, LS03T, firmware T-NKMAKUC-2743.0, app v0.2.0):**
| Method | Result |
|---|---|
| REST `POST http://<tv>:8001/api/v2/applications/<appId>` | **Launches the app, from an HDMI input**; returns `true`, HTTP 200. No pairing needed. |
| REST `GET` same URL | `{"running":true,"visible":true,"version":"0.2.0"}` |
| REST `DELETE` same URL | App closed (`running:false`) |
| WSS :8002 `ms.remote.control` `KEY_RETURN` (paired) | App handles BACK and exits (`running:false`) |
| WSS :8002 `ed.apps.launch` (DEEP_LINK, NATIVE_LAUNCH), `ed.installedApp.get` | **No reply, no effect** on this firmware |
| WS :8001 remote channel | `ms.channel.unauthorized` (expected; pairing is on 8002) |

Pairing notes: the first 8002 connection waits for an on-screen Allow; if not accepted in time the TV sends `ms.channel.timeOut`. Device Connection Manager Access Notification had been Disabled, and the owner switched it to First Time Only. IP Remote was already On (used by Control4). Node 24's built-in WebSocket connected but never delivered TV messages, so the script uses a minimal TLS WebSocket client. The REST GET status call failed (timed out) once earlier while the app had never run; later calls answered in about 1.2–1.5 s.

**Remaining:** which input the TV shows after app exit (HDMI return), reboot persistence (launch counter), Playback Lab loop/4K/mute/screensaver results.

### Launch source / exit destination (VERIFIED on TV with owner observation, 2026-12-07)
| Start state | Action | On screen (owner) | TV status |
|---|---|---|---|
| HDMI 4 | REST POST launch | App appears | running/visible true |
| App running | REST DELETE close | App closes | running false |
| App running (launched from HDMI) | Paired KEY_RETURN → app `exit()` | **SmartThings Home menu over Samsung TV (TV Plus), not HDMI** | running false |
| After close | Paired `KEY_HDMI4` | **No input change** | n/a |
| Samsung TV / Home page | REST POST launch | App appears | running/visible true at +8 s and +19 s |

Conclusions: REST launch and close work from both HDMI and the TV's own Home/TV Plus page, and REST status matched the screen in every observed case. An earlier report that the app "did not come up" from the Home page was a misread, not reproduced. **Exiting does not return to the previous HDMI input**, and `KEY_HDMI4` does not select an input on this firmware, so the integration must restore the input with the method its driver already uses on this TV (private driver handoff; not tested here).

### Playback Lab v0.2.0 results (VERIFIED on TV, owner observation and photos, not committed)
| Test | Result |
|---|---|
| HTML `<video loop muted>` 4K H.264 and HEVC, light and 25 Mbps; 1080p H.264 | **Plays and loops with no visible blip or black flash** at the loop point (owner). Measured stall values not yet photographed. |
| Tone clip muted / unmuted | Muted silent; unmuted 440 Hz tone audible (owner) |
| AVPlay seek restart (4K H.264, 4K HEVC), stop/prepare (4K HEVC), setLooping (4K HEVC) | **All failed before playback**: `prepareAsync` error `InvalidValuesError`, state IDLE. `webapis.avplay.setLooping` **exists** on this TV and `setLooping(true)` returned without error (it was called before prepare). |
| Still image, screensaver OFF requested | **No screensaver or Art Mode within 15 min** (owner) |
| Still image, screensaver default (control) | **No screensaver or Art Mode within 15 min** either (owner). So on this TV a foreground web app showing a still is not interrupted within 15 min regardless of `setScreenSaver`; the API call has no observable effect at this duration. Longer idle (e.g. Auto Power Off / Eco timers) untested. |

v0.2.0 AVPlay setup: URL from `location.href`, `setDisplayRect`, `setDisplayMethod`, `setStreamingProperty('SET_MODE_4K','TRUE')`, `setLooping` before prepare. **v0.2.1** tries source variants in turn (`href`, bare path, `tizen.filesystem` `wgt-package` URI, `href` + SET_MODE_4K), calls `setLooping` after prepare, adds a 1080p AVPlay baseline test, and shows the attempts and page URL on screen. Built, pending install.

### Playback Lab v0.2.1–v0.2.2 results (VERIFIED on TV; owner photos and observation)
- HTML loop, 4K HEVC 25 Mbps (v0.2.1): decoded **3840x2160**; wrap stall avg 65 ms / max 93 ms (rAF-sampled `currentTime`); one in-clip stall of 237 ms; `getVideoPlaybackQuality` reports 0/0 (not usable on this TV).
- AVPlay root cause: the page runs at the virtual `file:///index.html`, so URLs derived from `location.href` point nowhere (`InvalidValuesError` at prepare). `tizen.filesystem.resolve('wgt-package/…')` → `SecurityError` (no filesystem privilege on TV). **Working source: `file:///opt/usr/apps/<packageId>/res/wgt/<path>`** (packageId from `tizen.application.getCurrentApplication().appInfo`). `appInfo.iconPath` is `/opt/usr/apps/<pkg>/shared/res/<appId>.png`. The HTTP dev-server variant was configured but never reached (first variant succeeded); AVPlay over HTTP remains untested.
- AVPlay plays: 1080p H.264 (1920x1080), 4K H.264 25 Mbps and 4K HEVC 25 Mbps (stream info 3840x2160 h264/h265, state PLAYING).
- AVPlay seek-restart loop (seekTo(0)+play on `onstreamcompleted`) works: a completion every 10 s, playback continues. Gap metrics were **invalid** in v0.2.2: `oncurrentplaytime` fires about every 500 ms and stops after the first restart. v0.2.3 polls `getCurrentTime()` each frame and times the restart.
- **AVPlay `setLooping(true)` (called after prepare) loops 4K HEVC natively** on this consumer Frame: 3 loops, no completion events; measured wrap stall about 500 ms equals the 500 ms position-callback granularity, so the true gap is below the resolution of that measurement.
- **Owner visual, all loop methods: no freeze or black flash; the loop point is noticeable as a brief compression-quality and saturation change.** Likely encoder rate-control/GOP reset at clip start, and possibly TV picture-processing reset. Mitigation is on the media side (constant-quality or closed-GOP encoding, loop-designed content) and in picture settings, to be tested.
