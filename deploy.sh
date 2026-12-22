#!/bin/sh
# Copy the game to the Pi. Cloudflare keeps .js/.css for hours, so the Pi's
# index.html gets a version tag on every asset link to make browsers and
# Cloudflare fetch the new files straight away.
set -e
cd "$(dirname "$0")"
HOST="${1:-twenrick@raspberrypi.local}"
V="$(git rev-parse --short HEAD)"
rsync -az --delete --exclude test --exclude build.sh index.html css js sounds backgammon "$HOST:mahjong-teach/"
rsync -az server.py "$HOST:mahjong-serve.py"
ssh "$HOST" "sed -i -E 's#(href|src)=\"((\.\./)?(css|js)/[^\"?]+)\"#\\1=\"\\2?v=$V\"#g' mahjong-teach/index.html mahjong-teach/backgammon/index.html mahjong-teach/backgammon/review.html"
ssh "$HOST" "sed -i 's#js/engine-worker.js#js/engine-worker.js?v=$V#' mahjong-teach/backgammon/js/engine.js"
# restart so a changed server takes effect (this ends any tables in progress)
ssh "$HOST" "sudo systemctl restart mahjong-teach"
echo "Deployed version $V"
