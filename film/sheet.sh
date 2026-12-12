#!/bin/bash
set -eu
ffmpeg -loglevel error -y -pattern_type glob -i 'build/review/*.png' -vf 'scale=448:252,tile=4x8:padding=3:margin=3:color=gray' -frames:v 1 -q:v 2 build/sheet.jpg
