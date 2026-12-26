#!/bin/sh
# Copy the game to the Pi. Cloudflare keeps .js/.css for hours, so every
# page on the Pi gets a version tag on every asset link to make browsers and
# Cloudflare fetch the new files straight away.
#
# It only publishes the latest main, with nothing uncommitted, and one publish at
# a time: two at once leave a mix of both on the site.
set -e
cd "$(dirname "$0")"
HOST="${1:-twenrick@raspberrypi.local}"
V="$(git rev-parse --short HEAD)"
FILES="index.html 404.html favicon.ico robots.txt sitemap.xml css fonts js icons sounds mahjong backgammon cribbage hanafuda go chess durak stats you privacy"
LOCK=".tablesense-publishing"
SITE="https://tablesense.twenrick.com"
stop() { echo "Not published: $1" >&2; exit 1; }

# the lock comes first, so main cannot be published by someone else between the check and the copying
ssh "$HOST" "mkdir $LOCK" 2>/dev/null || {
  since="$(ssh "$HOST" "stat -c %y $LOCK 2>/dev/null | cut -c1-16")" || stop "could not reach $HOST."
  [ -n "$since" ] || stop "could not reach $HOST, or make the lock there."
  stop "another publish has been running since $since. If it was cut off, clear it with: ssh $HOST rmdir $LOCK"
}
trap 'ssh "$HOST" "rmdir $LOCK"' EXIT
trap 'exit 1' INT TERM HUP

MAIN="$(git ls-remote origin refs/heads/main | cut -f1)"
[ -n "$MAIN" ] || stop "could not ask GitHub what the latest main is."
[ "$(git rev-parse HEAD)" = "$MAIN" ] || stop "this is $V, but the latest main is $(echo "$MAIN" | cut -c1-7). Push or pull first."
[ -z "$(git status --porcelain -- $FILES server.py tablesense_stats.py tablesense_accounts.py deploy.sh)" ] || stop "there are uncommitted changes here. Publish from a clean copy of main."

rsync -az --delete --exclude test --exclude build.sh $FILES "$HOST:mahjong-teach/"
rsync -az server.py "$HOST:mahjong-serve.py"
rsync -az tablesense_stats.py tablesense_accounts.py "$HOST:"
# the counts of visits and games, and the accounts, kept away from the site's own files
ssh "$HOST" "mkdir -p -m 700 .tablesense"
ssh "$HOST" "find mahjong-teach -name '*.html' -exec sed -i -E 's#(href|src)=\"((\.\./|/)?(css|js|icons)/[^\"?]+)\"#\\1=\"\\2?v=$V\"#g' {} +"
ssh "$HOST" "sed -i 's#js/engine-worker.js#js/engine-worker.js?v=$V#' mahjong-teach/backgammon/js/engine.js"
ssh "$HOST" "sed -i 's#js/kata-worker.js#js/kata-worker.js?v=$V#' mahjong-teach/go/js/kata.js"
ssh "$HOST" "sed -i 's#js/brain-worker.js#js/brain-worker.js?v=$V#' mahjong-teach/chess/js/brain.js mahjong-teach/durak/js/brain.js mahjong-teach/hanafuda/js/brain.js mahjong-teach/cribbage/js/brain.js"
# restart so a changed server takes effect (this ends any tables in progress)
ssh "$HOST" "sudo systemctl restart mahjong-teach"

# the Pi has the files that are here (leaving out those given version tags above), and visitors get this version
wrong() { echo "Published $V, but $1" >&2; exit 1; }
DIFF="$(rsync -rcn --delete --itemize-changes --exclude test --exclude build.sh --exclude '*.html' --exclude /backgammon/js/engine.js --exclude /go/js/kata.js --exclude '/*/js/brain.js' $FILES "$HOST:mahjong-teach/")" || wrong "could not check the files on the Pi."
[ -z "$DIFF" ] || wrong "these files on the Pi are not the ones here:
$DIFF"
tries=0
until curl -fsS "$SITE/" 2>/dev/null | grep -q "?v=$V\""; do
  tries=$((tries + 1))
  [ $tries -lt 15 ] || wrong "$SITE is not serving it."
  sleep 2
done
# if the accounts could not be opened, the site runs without them and nobody can sign in
SIGNIN="$(curl -sS -o /dev/null -w '%{http_code}' "$SITE/api/me/")" || SIGNIN="no answer"
[ "$SIGNIN" = 200 ] || wrong "signing in does not work there ($SIGNIN). Look at: ssh $HOST journalctl -u mahjong-teach -n 20"
echo "Deployed version $V"
