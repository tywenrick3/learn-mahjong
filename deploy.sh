#!/bin/sh
# Copy the game to the Pi. Cloudflare keeps .js/.css for hours, so the Pi's
# index.html gets a version tag on every asset link to make browsers and
# Cloudflare fetch the new files straight away.
set -e
cd "$(dirname "$0")"
HOST="${1:-twenrick@raspberrypi.local}"
V="$(git rev-parse --short HEAD)"
rsync -az --delete index.html css js "$HOST:mahjong-teach/"
rsync -az deploy/serve.py "$HOST:mahjong-serve.py"
ssh "$HOST" "sed -i -E 's#(href|src)=\"((css|js)/[^\"?]+)\"#\\1=\"\\2?v=$V\"#g' mahjong-teach/index.html"
echo "Deployed version $V"
