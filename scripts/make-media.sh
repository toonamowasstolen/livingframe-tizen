#!/usr/bin/env bash
# Generate synthetic test media for QUEST-0003 into app/media/ (git-ignored; regenerate, never commit).
# Each clip is 10 s at 30 fps: the ffmpeg testsrc frame counter (0..299) plus a white sweep bar whose position is
# continuous across the loop point, so a loop gap shows as a freeze/jump of the bar and a pause on frame 299/0.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v ffmpeg >/dev/null || { echo "error: ffmpeg not installed (brew install ffmpeg)" >&2; exit 2; }
OUT=app/media
mkdir -p "$OUT"
D=10; R=30

src() { # $1=WxH, $2=bar width, $3=bar height
  echo "testsrc=size=$1:rate=$R:duration=$D[a];color=c=white:size=$2x$3:rate=$R:duration=$D[b];[a][b]overlay=x='t/$D*W':y=H*0.82:shortest=1,format=yuv420p"
}
IN=(-hide_banner -loglevel error -y -f lavfi -i)
OUTOPT=(-an -movflags +faststart -g $R -keyint_min $R)

ffmpeg "${IN[@]}" "$(src 3840x2160 80 216)" "${OUTOPT[@]}" -c:v libx264 -profile:v high -level:v 5.1 -preset medium -crf 24 \
  "$OUT/loop-h264-2160p30.mp4"
ffmpeg "${IN[@]}" "$(src 3840x2160 80 216)" "${OUTOPT[@]}" -c:v libx265 -profile:v main -preset medium -crf 26 -tag:v hvc1 \
  -x265-params log-level=error "$OUT/loop-hevc-2160p30.mp4"
ffmpeg "${IN[@]}" "$(src 1920x1080 40 108)" "${OUTOPT[@]}" -c:v libx264 -profile:v high -level:v 4.1 -preset medium -crf 22 \
  "$OUT/loop-h264-1080p30.mp4"
# High-bitrate variants (about 25 Mbps, temporal noise) approximating real art video decoder load.
NOISY="$(src 3840x2160 80 216),noise=alls=18:allf=t"
ffmpeg "${IN[@]}" "$NOISY" "${OUTOPT[@]}" -c:v libx264 -profile:v high -level:v 5.1 -preset fast \
  -b:v 25M -maxrate 30M -bufsize 50M "$OUT/heavy-h264-2160p30.mp4"
ffmpeg "${IN[@]}" "$NOISY" "${OUTOPT[@]}" -c:v libx265 -profile:v main -preset fast -tag:v hvc1 \
  -b:v 25M -x265-params log-level=error:vbv-maxrate=30000:vbv-bufsize=50000 "$OUT/heavy-hevc-2160p30.mp4"
# Clip with an audible 440 Hz tone, to verify that muted playback is silent.
ffmpeg -hide_banner -loglevel error -y -f lavfi -i "$(src 1920x1080 40 108)" -f lavfi -i "sine=frequency=440:duration=$D" \
  -c:v libx264 -profile:v high -level:v 4.1 -crf 22 -g $R -c:a aac -b:a 96k -shortest -movflags +faststart \
  "$OUT/tone-h264-1080p30.mp4"
# Still image for screensaver / idle tests (soft gradient, low burn-in risk).
ffmpeg -hide_banner -loglevel error -y -f lavfi -i "gradients=size=3840x2160:c0=0x2b4a66:c1=0xd39a55:duration=1:speed=0" \
  -frames:v 1 "$OUT/still-2160p.jpg"
ls -l "$OUT"
