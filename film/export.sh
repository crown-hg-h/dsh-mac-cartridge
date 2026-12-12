#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build ../media
python3 score.py
./node_modules/.bin/remotion render src/index.jsx Cartridge build/picture.mp4 --codec=h264 --crf=16 --pixel-format=yuv420p --concurrency=4 --overwrite
ffmpeg -hide_banner -loglevel error -y -i build/picture.mp4 -i build/score.wav -c:v copy -c:a aac -b:a 256k -ar 48000 -t 40 -movflags +faststart -metadata title="DSH 卡带 · Mac 上的复杂任务，交给 AI" -metadata artist="DSH Mac Cartridge" ../media/DSH-Cartridge.mp4
./node_modules/.bin/remotion still src/index.jsx Cover build/cover.png --overwrite
ffmpeg -hide_banner -loglevel error -y -i build/cover.png -q:v 2 -pix_fmt yuvj444p -frames:v 1 ../media/cover.jpg

# Still frames from the finished movie, with the same captions as the 16:9 cut.
for item in apps:5.8667 draw:12.6 sheet:20.1 chat:26.2 stocks:34.5; do
  ffmpeg -hide_banner -loglevel error -y -ss "${item#*:}" -i ../media/DSH-Cartridge.mp4 \
    -frames:v 1 -q:v 2 -vf scale=1600:900 -pix_fmt yuvj444p "../media/${item%:*}.jpg"
done
