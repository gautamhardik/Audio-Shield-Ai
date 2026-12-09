#!/usr/bin/env bash
# Cuts the screen recording into the launch video's shots.
# Crop = the browser window only (no wallpaper, no taskbar). 60 fps, 1600x970, which the
# video shows at 1:1 so nothing is rescaled. A shot is one or more source ranges
# "start:end:speed" joined back to back; HOLD freezes the last frame. Real speed except
# the file-dialog pick, slowed so the chosen file is readable. The audio of the two
# result shots is saved separately as WAV.
# Usage: bash scripts/cut-clips.sh <path to demo.mp4>
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="$1"
OUT=public/clips
mkdir -p "$OUT" public/audio
shot() { # name hold "s:e:speed" ...
  local name=$1 hold=$2; shift 2
  local fc="" ins="" i=0
  for r in "$@"; do
    IFS=: read -r s e sp <<<"$r"
    fc+="[0:v]trim=$s:$e,setpts=(PTS-STARTPTS)/$sp,crop=2455:1489:248:65,scale=1600:970:flags=lanczos,fps=60[v$i];"
    ins+="[v$i]"; i=$((i+1))
  done
  fc+="${ins}concat=n=$i:v=1:a=0,tpad=stop_mode=clone:stop_duration=$hold,format=yuv420p[out]"
  ffmpeg -v error -y -i "$SRC" -filter_complex "$fc" -map "[out]" -an \
    -c:v libx264 -preset slow -crf 14 -movflags +faststart "$OUT/$name.mp4"
  printf '%-12s %s\n' "$name" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$name.mp4")"
}
rm -f "$OUT"/*.mp4
# Each dialog shot ends on its last sharp frame, before the recorder's motion-blurred zoom-out
# (measured: blur starts at 22.87 s and 65.2 s), and holds it briefly. Other shots also end
# before a zoom or scroll starts.
shot hero        0    0.3:8.6:1
shot browse      0    13.5:19.8:1
shot dialog-real 0.35 21.9:22.7:0.5
shot genuine     0    24.2:46.2:1
shot browse-2    0    56.4:57.78:1
shot dialog-fake 0.35 60.2:65.15:1
shot synthetic   0    66.4:82.2:1
shot how         0    124.6:132.6:1
shot accuracy    0    134.4:140.4:1
# Recording audio under the two result shots: silent except the sample clip playing.
ffmpeg -v error -y -ss 24.2 -to 46.2 -i "$SRC" -vn -ac 2 -ar 48000 -c:a pcm_s16le public/audio/play-real.wav
ffmpeg -v error -y -ss 66.4 -to 82.2 -i "$SRC" -vn -ac 2 -ar 48000 -c:a pcm_s16le public/audio/play-fake.wav
