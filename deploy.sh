#!/bin/sh
# Copy the game to the Pi. Cloudflare keeps .js/.css for hours, so every
# page on the Pi gets a version tag on every asset link to make browsers and
# Cloudflare fetch the new files straight away.
set -e
cd "$(dirname "$0")"
HOST="${1:-twenrick@raspberrypi.local}"
V="$(git rev-parse --short HEAD)"
rsync -az --delete --exclude test --exclude build.sh index.html 404.html favicon.ico css js icons sounds mahjong backgammon cribbage hanafuda go chess durak stats "$HOST:mahjong-teach/"
rsync -az server.py "$HOST:mahjong-serve.py"
rsync -az tablesense_stats.py "$HOST:"
# the counts of visits and games, kept away from the site's own files
ssh "$HOST" "mkdir -p -m 700 .tablesense"
ssh "$HOST" "find mahjong-teach -name '*.html' -exec sed -i -E 's#(href|src)=\"((\.\./|/)?(css|js|icons)/[^\"?]+)\"#\\1=\"\\2?v=$V\"#g' {} +"
ssh "$HOST" "sed -i 's#js/engine-worker.js#js/engine-worker.js?v=$V#' mahjong-teach/backgammon/js/engine.js"
ssh "$HOST" "sed -i 's#js/kata-worker.js#js/kata-worker.js?v=$V#' mahjong-teach/go/js/kata.js"
ssh "$HOST" "sed -i 's#js/brain-worker.js#js/brain-worker.js?v=$V#' mahjong-teach/chess/js/brain.js mahjong-teach/durak/js/brain.js mahjong-teach/hanafuda/js/brain.js mahjong-teach/cribbage/js/brain.js"
# restart so a changed server takes effect (this ends any tables in progress)
ssh "$HOST" "sudo systemctl restart mahjong-teach"
echo "Deployed version $V"
