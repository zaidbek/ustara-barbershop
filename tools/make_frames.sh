#!/usr/bin/env bash
# Нарезает видео 360 на кадры WebP для сайта и пишет manifest.json.
# Использование: make_frames.sh <видео> <папка_assets/frames> [кадров=120] [высота=1280]
set -euo pipefail
IN="$1"; OUT="$2"; N="${3:-120}"; H="${4:-1280}"
mkdir -p "$OUT"
rm -f "$OUT"/frame_*.webp
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$IN")
FPS=$(python3 -c "print($N/$DUR)")
ffmpeg -v error -i "$IN" -vf "fps=$FPS,scale=-2:'min($H,ih)'" -frames:v "$N" -c:v libwebp -quality 78 "$OUT/frame_%03d.webp"
COUNT=$(ls "$OUT"/frame_*.webp | wc -l)
IFS=, read W HH < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$OUT/frame_001.webp")
printf '{"count":%d,"width":%d,"height":%d,"pattern":"frame_{i}.webp","pad":3}\n' "$COUNT" "$W" "$HH" > "$OUT/manifest.json"
cat "$OUT/manifest.json"
