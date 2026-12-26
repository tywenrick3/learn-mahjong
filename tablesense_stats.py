"""What the owner's page shows: visitors, games, and how hard the computer works.

Pages send small notes (js/count.js): a page was opened, someone is still there, a game
began, a game ended, a lesson was begun or finished, something on the page broke. A
browser is known only by a random number it made up, and only a hash of that is kept. No
names, no internet addresses. Someone new who came by a link we posted (?from=a-name), or
by a link to a friend's table, is remembered as having come that way.

Nobody on the Pi's own home connection is counted: that is the owner, and our tests. Nor is the
owner anywhere else, while signed in. A game at our own table counts if a visitor plays at it.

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
import socket
import sqlite3
import ssl
import threading
import time

GAMES = ('mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak')
PAGES = ('home', 'play', 'learn', 'history', 'review')
HERE_SECONDS = 100       # a page says it is still open once a minute
SAVE_SECONDS = 20        # writes are gathered up, to spare the Pi's memory card
MAX_HERE = 5000          # browsers remembered as present
MAX_NEW = 20000          # different browsers counted in one day
MAX_NOTES = 200          # notes a second, from everyone together
MAX_PROBLEMS = 200       # different problems kept in one day
MAX_SOURCES = 60         # different links that people came by
MAX_LESSONS = 300        # different lessons counted in one day
KEEP_PROBLEMS = 60       # days
WEEKS = 8                # of new visitors, to see who came back
BACKUP_LATE = 3 * 86400  # seconds without a backup before it is worth saying
SOURCE_RE = re.compile(r'[a-z0-9][a-z0-9-]{0,23}')
ID_RE = re.compile(r'^[0-9a-f]{32}$')
LESSON_RE = re.compile(r'[1-9]\d? [^\x00-\x1f<>]{1,70}')     # its place and its title
PLACE_RE = re.compile(r'[\w./-]{1,80}(:\d{1,6})?')           # a file of ours, and the line
VERSION_RE = re.compile(r'[0-9a-f]{7,12}')

TABLES = '''
CREATE TABLE IF NOT EXISTS counts (day TEXT, what TEXT, game TEXT, how TEXT, n INTEGER, PRIMARY KEY (day, what, game, how));
CREATE TABLE IF NOT EXISTS seen (day TEXT, who TEXT, PRIMARY KEY (day, who)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS people (who TEXT PRIMARY KEY, first TEXT) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS came (who TEXT PRIMARY KEY, source TEXT, began INTEGER, ended INTEGER) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS peaks (what TEXT PRIMARY KEY, n INTEGER, at INTEGER);
CREATE TABLE IF NOT EXISTS lessons (day TEXT, game TEXT, lesson TEXT, begun INTEGER, done INTEGER, PRIMARY KEY (day, game, lesson));
CREATE TABLE IF NOT EXISTS problems (day TEXT, text TEXT, place TEXT, page TEXT, browser TEXT, version TEXT, n INTEGER, at INTEGER,
  PRIMARY KEY (day, text, place, page, browser, version));
'''


class Stats:
    def __init__(self, folder, clock=time.time):
        self.clock, self.folder = clock, folder
        self.lock = threading.Lock()
        self.db = sqlite3.connect(os.path.join(folder, 'stats.db'), check_same_thread=False)
        self.db.executescript(TABLES)
        self.here = {}             # who -> (when, game, how, page)
        self.saved = clock()
        self.waiting = None        # the timer that saves what is left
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

    def crowded(self):
        now = self.clock()
        if int(now) != self.second[0]:
            self.second = [int(now), 0]
        self.second[1] += 1
        return self.second[1] > MAX_NOTES

    def problem(self, m, agent=''):
        """Something broke on a page."""
        text, place, page, game, version = (m.get(k) for k in ('text', 'at', 'page', 'game', 'version'))
        if page not in PAGES or not isinstance(text, str) or not text.strip():
            return False
        text = ' '.join(''.join(c if c.isprintable() else ' ' for c in text).split())[:160]
        place = place if isinstance(place, str) and PLACE_RE.fullmatch(place) else ''
        version = version if isinstance(version, str) and VERSION_RE.fullmatch(version) else ''
        page, by = f'{game} {page}' if game in GAMES else page, browser(agent)
        with self.lock:
            if self.crowded():
                return False
            today, now = self.day(), self.clock()
            if self.db.execute('SELECT COUNT(*) FROM problems WHERE day = ?', (today,)).fetchone()[0] >= MAX_PROBLEMS:
                return False
            self.db.execute('DELETE FROM problems WHERE day < ?', (self.day(KEEP_PROBLEMS),))
            self.db.execute('INSERT INTO problems VALUES (?, ?, ?, ?, ?, ?, 1, ?) ON CONFLICT DO UPDATE SET n = n + 1, at = excluded.at',
                            (today, text, place, page, by, version, int(now)))
            self.save(now)
        return True

    def lesson(self, m):
        game, lesson, done = m.get('game'), m.get('lesson'), m.get('what') == 'lesson-done'
        if game not in GAMES or not isinstance(lesson, str) or not LESSON_RE.fullmatch(lesson):
            return False
        with self.lock:
            if self.crowded():
                return False
            today = self.day()
            if self.db.execute('SELECT COUNT(*) FROM lessons WHERE day = ?', (today,)).fetchone()[0] >= MAX_LESSONS:
                return False
            self.db.execute('INSERT INTO lessons VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET begun = begun + excluded.begun, done = done + excluded.done',
                            (today, game, lesson, int(not done), int(done)))
            self.save(self.clock())
        return True

    def note(self, m, agent=''):
        """One note from a page. Anything that is not expected is ignored."""
        if not isinstance(m, dict) or robot(agent):
            return False
        if m.get('what') == 'problem':
            return self.problem(m, agent)
        if m.get('what') in ('lesson', 'lesson-done'):
            return self.lesson(m)
        what, game, how, page, who = (m.get(k) for k in ('what', 'game', 'how', 'page', 'who'))
        if what not in ('open', 'here', 'begin', 'end', 'join', 'stay', 'invite', 'invite-begin') or page not in PAGES:
            return False
        if game not in GAMES:
            if page != 'home' or what not in ('open', 'here'):
                return False
            game = ''
        how = how if how == 'friend' else 'solo'
        who = hashlib.sha256(who.encode()).hexdigest()[:20] if isinstance(who, str) and ID_RE.match(who) else None
        now = self.clock()
        with self.lock:
            if self.crowded():
                return False
            today = self.day()
            if who:
                self.present(who, (now, game, how, page))
                if self.db.execute('SELECT COUNT(*) FROM seen WHERE day = ?', (today,)).fetchone()[0] < MAX_NEW:
                    self.db.execute('INSERT OR IGNORE INTO seen VALUES (?, ?)', (today, who))
                    if self.db.execute('INSERT OR IGNORE INTO people VALUES (?, ?)', (who, today)).rowcount:
                        self.came(who, m.get('from'))
                if what in ('begin', 'end', 'join', 'stay'):
                    self.db.execute(f"UPDATE came SET {'began' if what in ('begin', 'join') else 'ended'} = 1 WHERE who = ?", (who,))
            if what not in ('here', 'join', 'stay'):  # the host has counted the game
                self.add(today, page if what == 'open' else what, game, how if what != 'open' else '')
                if what in ('begin', 'end') and game == 'mahjong' and m.get('full') is True:
                    self.add(today, f'full-{what}', game, how)  # and among those, full riichi
                if what in ('begin', 'end') and game == 'go' and m.get('kind') == 'capture':
                    self.add(today, f'capture-{what}', game, how)  # and the capture game of Go
            self.save(now)
        return True

    def present(self, who, seen):
        now = seen[0]
        if who not in self.here and len(self.here) >= MAX_HERE:
            return
        self.here[who] = seen
        self.here = {k: v for k, v in self.here.items() if now - v[0] < HERE_SECONDS}
        self.peak('people', len(self.here))

    def came(self, who, source):
        if not isinstance(source, str) or not SOURCE_RE.fullmatch(source):
            return
        known = [s for s, in self.db.execute('SELECT DISTINCT source FROM came')]
        self.db.execute('INSERT OR IGNORE INTO came VALUES (?, ?, 0, 0)', (who, source if source in known or len(known) < MAX_SOURCES else 'other'))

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
        elif not self.waiting:  # nothing more may come for hours
            self.waiting = threading.Timer(SAVE_SECONDS, self.flush)
            self.waiting.daemon = True
            self.waiting.start()

    def flush(self):
        try:
            with self.lock:
                self.waiting = None
                self.save(self.clock(), True)
        except sqlite3.Error:
            pass  # a full disk, or we have stopped

    def close(self):
        with self.lock:
            self.db.commit()
            self.db.close()

    def returns(self, q):
        """Of the visitors who were new in one week, how many came back within the next seven days.
        Only weeks whose people have all had their seven days."""
        out = []
        for w in range(WEEKS):
            start, end = self.day(7 * w + 14), self.day(7 * w + 8)
            new = q('SELECT COUNT(*) FROM people WHERE first BETWEEN ? AND ?', start, end)[0][0]
            back = q("SELECT COUNT(*) FROM people WHERE first BETWEEN ? AND ? AND EXISTS (SELECT 1 FROM seen WHERE seen.who = people.who AND day > first AND day <= date(first, '+7 days'))", start, end)[0][0]
            out.append({'from': start, 'to': end, 'new': new, 'back': back})
        return out[::-1]

    def sources(self, q):
        """The people each link brought: how many began a game, finished one, came back on another day,
        and came back in their second week, of those whose second week is over."""
        later = "EXISTS (SELECT 1 FROM seen WHERE seen.who = came.who AND day {})"
        return [dict(zip(('from', 'new', 'began', 'ended', 'back', 'ripe', 'second'), r)) for r in q(f'''SELECT source, COUNT(*), SUM(began), SUM(ended), SUM({later.format('> first')}),
            SUM(first <= ?), SUM(first <= ? AND {later.format("BETWEEN date(first, '+7 days') AND date(first, '+13 days')")})
            FROM came JOIN people USING (who) GROUP BY source ORDER BY COUNT(*) DESC, source''', self.day(14), self.day(14))]

    def backed_up(self):
        """When the daily copy last finished: it leaves a mark here."""
        try:
            return int(os.stat(os.path.join(self.folder, 'backed-up')).st_mtime)
        except OSError:
            return None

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
            problems = [dict(zip(('text', 'at', 'n', 'when', 'pages', 'browsers', 'versions', 'days'), r)) for r in q(
                '''SELECT text, place, SUM(n), MAX(at), GROUP_CONCAT(DISTINCT page), GROUP_CONCAT(DISTINCT browser), GROUP_CONCAT(DISTINCT version), COUNT(DISTINCT day)
                   FROM problems WHERE day >= ? GROUP BY text, place ORDER BY MAX(at) DESC LIMIT 30''', self.day(13))]
            lessons = {}
            for game, lesson, begun, done in q('SELECT game, lesson, SUM(begun), SUM(done) FROM lessons WHERE day >= ? GROUP BY game, lesson', since):
                lessons.setdefault(game, []).append({'at': int(lesson.split()[0]), 'title': lesson.split(' ', 1)[1], 'begun': begun, 'done': done})
            for l in lessons.values():
                l.sort(key=lambda x: x['at'])
            return {
                'problems': problems,
                'broke': q('SELECT COALESCE(SUM(n), 0) FROM problems WHERE at > ?', int(now) - 86400)[0][0],
                'lessons': lessons,
                'returns': self.returns(q),
                'sources': self.sources(q),
                'backup': {'at': self.backed_up(), 'late': bool(self.backed_up()) and now - self.backed_up() > BACKUP_LATE},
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


ROBOT_RE = re.compile(r'(?<!cu)bots?\b|crawl|spider|slurp|headless|lighthouse|inspectiontool|googleother|google-|facebookexternalhit|mediapartners', re.I)


def robot(agent):
    """A search engine and the like, going by what it says it is. (Cubot makes telephones.)"""
    return bool(ROBOT_RE.search(agent[:500]))


def browser(agent):
    """'Safari 17 on iPhone': enough to try the same thing, and no more."""
    agent = agent[:300]  # whatever a visitor sends: never search through much of it
    on = next((name for sign, name in (('iPhone', 'iPhone'), ('iPad', 'iPad'), ('Android', 'Android'), ('Windows', 'Windows'), ('CrOS', 'ChromeOS'), ('Macintosh', 'Mac'), ('Linux', 'Linux')) if sign in agent), 'something else')
    for name, sign in (('Edge', r'Edg(?:A|iOS)?/(\d{1,4})'), ('Samsung Internet', r'SamsungBrowser/(\d{1,4})'), ('Opera', r'OPR/(\d{1,4})'), ('Firefox', r'(?:Firefox|FxiOS)/(\d{1,4})'),
                       ('Chrome', r'(?:Chrome|CriOS)/(\d{1,4})'), *([('Safari', r'Version/(\d{1,4})')] if 'Safari' in agent else [])):
        m = re.search(sign, agent)
        if m:
            return f'{name} {m[1]} on {on}'
    return f'A browser on {on}'


class Home:
    """The internet connection this computer is on, asked of Cloudflare now and then. It is kept
    in memory only, to tell the owner's visits and our own tests from everybody else's."""
    def __init__(self, same):
        self.same, self.known = same, set()   # same: turns an address into the connection it belongs to

    def has(self, connection):
        return connection in self.known

    @staticmethod
    def ask(family, site='tablesense.twenrick.com'):
        where = socket.getaddrinfo(site, 443, family, socket.SOCK_STREAM)[0][4]
        with socket.socket(family, socket.SOCK_STREAM) as s:
            s.settimeout(10)
            s.connect(where)
            with ssl.create_default_context().wrap_socket(s, server_hostname=site) as t:
                t.sendall(f'GET /cdn-cgi/trace HTTP/1.0\r\nHost: {site}\r\nUser-Agent: TableSense/1.0\r\n\r\n'.encode())
                got = b''
                while len(got) < 20000 and (part := t.recv(4096)):
                    got += part
        return re.search(rb'^ip=(\S+)', got, re.M)[1].decode()

    def look(self):
        for family in (socket.AF_INET, socket.AF_INET6):
            try:
                self.known = set(sorted(self.known)[-20:]) | {self.same(self.ask(family))}
            except (OSError, TypeError, IndexError, ValueError):
                pass  # no such connection, or none just now

    def watch(self, every=3600):
        def go():
            while True:
                self.look()
                time.sleep(every if self.known else 60)
        threading.Thread(target=go, daemon=True).start()
        return self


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
