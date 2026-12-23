"""What the owner's page shows: visitors, games, and how hard the computer works.

Pages send small notes (js/count.js): a page was opened, someone is still there, a game
began, a game ended. A browser is known only by a random number it made up, and only a
hash of that is kept. No names, no internet addresses.

Everything lives in one folder outside the site, by default ~/.tablesense:
  stats.db   the counts          key   the secret in the owner's link
If the folder does not exist, nothing is counted. Only the standard library is used.
"""
import datetime
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import sqlite3
import threading
import time

GAMES = ('mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak')
PAGES = ('home', 'play', 'learn', 'history', 'review')
HERE_SECONDS = 100       # a page says it is still open once a minute
SAVE_SECONDS = 20        # writes are gathered up, to spare the Pi's memory card
MAX_HERE = 5000          # browsers remembered as present
MAX_NEW = 20000          # different browsers counted in one day
MAX_NOTES = 200          # notes a second, from everyone together
ID_RE = re.compile(r'^[0-9a-f]{32}$')

TABLES = '''
CREATE TABLE IF NOT EXISTS counts (day TEXT, what TEXT, game TEXT, how TEXT, n INTEGER, PRIMARY KEY (day, what, game, how));
CREATE TABLE IF NOT EXISTS seen (day TEXT, who TEXT, PRIMARY KEY (day, who)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS people (who TEXT PRIMARY KEY, first TEXT) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS peaks (what TEXT PRIMARY KEY, n INTEGER, at INTEGER);
'''


class Stats:
    def __init__(self, folder, clock=time.time):
        self.clock = clock
        self.lock = threading.Lock()
        self.db = sqlite3.connect(os.path.join(folder, 'stats.db'), check_same_thread=False)
        self.db.executescript(TABLES)
        self.here = {}             # who -> (when, game, how, page)
        self.saved = clock()
        self.second = [0, 0]
        path = os.path.join(folder, 'key')
        if not os.path.exists(path):
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as f:
                f.write(secrets.token_urlsafe(32))
        with open(path) as f:
            self.key = f.read().strip()

    def opens(self, key):
        return bool(self.key) and hmac.compare_digest(key.encode(), self.key.encode())

    def day(self, back=0):
        return (datetime.date.fromtimestamp(self.clock()) - datetime.timedelta(days=back)).isoformat()

    def note(self, m):
        """One note from a page. Anything that is not expected is ignored."""
        if not isinstance(m, dict):
            return False
        what, game, how, page, who = (m.get(k) for k in ('what', 'game', 'how', 'page', 'who'))
        if what not in ('open', 'here', 'begin', 'end') or page not in PAGES:
            return False
        if game not in GAMES:
            if page != 'home' or what in ('begin', 'end'):
                return False
            game = ''
        how = how if how == 'friend' else 'solo'
        who = hashlib.sha256(who.encode()).hexdigest()[:20] if isinstance(who, str) and ID_RE.match(who) else None
        now = self.clock()
        with self.lock:
            if int(now) != self.second[0]:
                self.second = [int(now), 0]
            self.second[1] += 1
            if self.second[1] > MAX_NOTES:
                return False
            today = self.day()
            if who:
                self.present(who, (now, game, how, page))
                if self.db.execute('SELECT COUNT(*) FROM seen WHERE day = ?', (today,)).fetchone()[0] < MAX_NEW:
                    self.db.execute('INSERT OR IGNORE INTO seen VALUES (?, ?)', (today, who))
                    self.db.execute('INSERT OR IGNORE INTO people VALUES (?, ?)', (who, today))
            if what != 'here':
                self.add(today, page if what == 'open' else what, game, how if what != 'open' else '')
            self.save(now)
        return True

    def present(self, who, seen):
        now = seen[0]
        if who not in self.here and len(self.here) >= MAX_HERE:
            return
        self.here[who] = seen
        self.here = {k: v for k, v in self.here.items() if now - v[0] < HERE_SECONDS}
        self.peak('people', len(self.here))

    def add(self, day, what, game, how):
        self.db.execute('INSERT INTO counts VALUES (?, ?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', (day, what, game, how))

    def peak(self, what, n):
        self.db.execute('INSERT INTO peaks VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET n = excluded.n, at = excluded.at WHERE excluded.n > n', (what, n, int(self.clock())))

    def tables(self, n):
        """How many tables of friends are open, told whenever one opens."""
        try:
            with self.lock:
                self.peak('tables', n)
                self.save(self.clock())
        except sqlite3.Error:
            pass  # a full disk must not stop anyone from playing

    def save(self, now, must=False):
        if must or now - self.saved >= SAVE_SECONDS or now < self.saved:
            self.db.commit()
            self.saved = now

    def close(self):
        with self.lock:
            self.db.commit()
            self.db.close()

    def report(self, days=30):
        now = self.clock()
        with self.lock:
            self.save(now, True)
            q = lambda sql, *a: self.db.execute(sql, a).fetchall()
            since = self.day(days - 1)
            seen = dict(q('SELECT day, COUNT(*) FROM seen WHERE day >= ? GROUP BY day', since))
            new = dict(q('SELECT first, COUNT(*) FROM people WHERE first >= ? GROUP BY first', since))
            played = dict(q("SELECT day, SUM(n) FROM counts WHERE what = 'begin' AND day >= ? GROUP BY day", since))
            games = {g: {} for g in GAMES}
            for what, game, how, n in q('SELECT what, game, how, SUM(n) FROM counts WHERE day >= ? GROUP BY what, game, how', since):
                if game:
                    kind = how if what == 'begin' else what
                    games[game][kind] = games[game].get(kind, 0) + n
            here = [v for v in self.here.values() if now - v[0] < HERE_SECONDS]
            first = q('SELECT MIN(first) FROM people')[0][0]
            tables = {}
            for _, game, how, page in here:
                if page == 'play':
                    tables.setdefault(game, {'solo': 0, 'friend': 0})[how] += 1
            return {
                'now': {'people': len(here), 'playing': tables, 'learning': sum(v[3] == 'learn' for v in here)},
                'since': first,
                'today': {'people': seen.get(self.day(), 0), 'new': new.get(self.day(), 0), 'games': played.get(self.day(), 0)},
                'week': q('SELECT COUNT(DISTINCT who) FROM seen WHERE day >= ?', self.day(6))[0][0],
                'month': q('SELECT COUNT(DISTINCT who) FROM seen WHERE day >= ?', since)[0][0],
                'everyone': q('SELECT COUNT(*) FROM people')[0][0],
                'days': [{'day': d, 'people': seen.get(d, 0), 'new': new.get(d, 0), 'games': played.get(d, 0)} for d in (self.day(i) for i in range(days - 1, -1, -1))],
                'games': games,
                'peaks': {what: {'n': n, 'at': at} for what, n, at in q('SELECT what, n, at FROM peaks')},
            }


def machine(folder='/'):
    """How hard this computer is working. What cannot be read is left out."""
    out = {}
    try:
        out['busy'] = round(os.getloadavg()[0] / (os.cpu_count() or 1), 3)  # 1 is all of it
    except OSError:
        pass
    try:
        with open('/proc/meminfo') as f:
            mem = {l.split(':')[0]: int(l.split()[1]) for l in f}
        out['memory'] = round(1 - mem['MemAvailable'] / mem['MemTotal'], 3)
    except (OSError, KeyError, ValueError):
        pass
    try:
        with open('/sys/class/thermal/thermal_zone0/temp') as f:
            out['heat'] = round(int(f.read()) / 1000)
    except (OSError, ValueError):
        pass
    try:
        with open('/proc/uptime') as f:
            out['up'] = int(float(f.read().split()[0]))
    except (OSError, ValueError):
        pass
    disk = shutil.disk_usage(folder)
    out['disk'] = round(disk.used / (disk.used + disk.free), 3)
    out['free'] = disk.free
    return out


def open_stats(folder):
    """The counts kept in this folder, or None when it is not there or cannot be used."""
    if not os.path.isdir(folder):
        return None
    try:
        return Stats(folder)
    except (OSError, sqlite3.Error) as err:
        print(f'Not counting visits: {err}', flush=True)
        return None


def read(body):
    try:
        return json.loads(body)
    except ValueError:
        return None
