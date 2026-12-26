"""Accounts: who is signed in, and what they chose to be called.

People sign in with a six-digit code sent to their email. The address itself is never
kept, only a keyed fingerprint of it, enough to know it when it is typed again.

  GET  /api/me/          {} or {"me": ...}, or {"new": true} after a right code from a new address
  GET  /api/me/data      everything kept about you, as a file
  POST /api/me/code      {"email"}                              send a code. {"known": true}: only if the address
                         has an account, because today's emails for new ones are used up
  POST /api/me/in        {"code"}                               sign in with it
  POST /api/me/new       {"name", "username", "picture", "age"} make the account
  POST /api/me/change    {"name", "username", "picture"}
  POST /api/me/sync      {"id", "rev", "put"}                 finished games, lessons and settings, both ways
  GET  /api/me/friends   your friends, requests, link and choices
  POST /api/me/here      {"game", "page"}                      still on the site
  POST /api/me/find      {"username"} or {"link"}              who that is; a link works signed out too
  POST /api/me/ask       {"username"}                          ask to be friends
  POST /api/me/answer    {"username", "yes"}                   answer a request
  POST /api/me/befriend  {"link"}                              say yes to somebody's friend link
  POST /api/me/unfriend  {"username"}      block, unblock      the same
                         ask and answer also take {"room", "peer"}: somebody at the same table
  POST /api/me/invite    {"username", "game", "room"}          invite a friend to the table you are at
  POST /api/me/decline   {"username"}                          say no to their invitation
  POST /api/me/uninvite  {}                                    take back the invitations you sent
  POST /api/me/result    {"room", "game", "id", "with"}        a game with friends is over; with: [[peer, "me", "them" or ""]], who won
  POST /api/me/set       {"findable", "online"}
  POST /api/me/link      {}                                    a new friend link; the old one stops working
  POST /api/me/out       {}                                     sign out in this browser
  POST /api/me/delete    {}
  POST /api/owner/...    for the site's owner only: claim, find, rename, remove

Everything lives in one folder outside the site, by default ~/.tablesense:
  accounts.db    the accounts      accounts.key   the key of the fingerprints
  resend.key     put there by hand, for sending email
Without resend.key there are no accounts and the rest of the site works as before. On your
own computer, start the server with --show-codes to have codes printed instead of sent.
Only the standard library is used.
"""
import hashlib
import hmac
import ipaddress
import json
import os
import re
import secrets
import sqlite3
import threading
import time
import unicodedata
import urllib.error
import urllib.request

PICTURES = ('boat', 'peak', 'light', 'moon', 'pavilion', 'castle', 'birch', 'blossom', 'maple', 'crane', 'lantern', 'fish',
            'sparrow', 'fox', 'pine', 'wave', 'wisteria', 'knight')  # js/pictures.js
RESERVED = {'admin', 'administrator', 'moderator', 'mod', 'support', 'help', 'staff', 'owner', 'official', 'system', 'root', 'security',
            'tablesense', 'coach', 'computer', 'player', 'guest', 'you', 'me', 'everyone', 'nobody', 'null', 'undefined', 'deleted'}
MINUTE, HOUR, DAY = 60, 3600, 86400
CODE_SECONDS = 10 * MINUTE
NEW_SECONDS = 30 * MINUTE    # to fill in a profile after a right code
TRIES = 5                    # guesses at one code
SESSION_SECONDS = 90 * DAY   # since the last visit
MAX_SESSIONS = 20            # devices signed in to one account
MAX_BODY = 2000
MAILS_A_DAY = 80             # to everyone together; Resend's free plan stops at 100
MAILS_NEW = 50               # of them, to addresses without an account. The rest is for people coming back
PER_ADDRESS = ((3, 15 * MINUTE), (6, DAY))   # to one address, asked for from one connection
PER_ADDRESS_ALL = ((8, HOUR), (20, DAY))     # and from everywhere: a stranger alone cannot keep you out
PER_CONNECTION = ((10, HOUR), (20, DAY))
PER_AREA = ((20, HOUR), (40, DAY))
WRITES = ((30, 10 * MINUTE),)  # changes by one account
SYNCS = ((300, 10 * MINUTE),)
MAX_SYNC = 600000            # bytes in one request to sync
MAX_GAME = 100000            # letters in one finished game
MAX_KEPT = 1000000           # letters kept for one person
GAMES_KEPT = 20              # of each game, as in the browser
LOOKS = ((30, 10 * MINUTE), (200, DAY))  # people looked up by one account
LINKS = ((60, HOUR),)        # friend links opened from one connection
MAX_FRIENDS = 200
MAX_ASKED = 20               # requests of yours that wait for an answer
MAX_ASKS = 100               # requests waiting for you
ASK_DAYS = 30                # then a request is forgotten; a refused one cannot be repeated until then
HERE_SECONDS = 45            # without a sign of life, and you are no longer here
INVITE_SECONDS = 10 * MINUTE
INVITES = ((20, 10 * MINUTE),)
RESULTS = ((60, HOUR),)
AGREE_SECONDS = 10 * MINUTE  # for both players to report the same result
MAX_TOGETHER = 5000          # games kept for two friends
PLAYED_KEPT = 2000            # finished games that count for the games you play most
MAX_COUNTED = 20000          # addresses and connections whose requests are being counted

EMAIL_RE = re.compile(r"^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]*$")
ROOM_RE = re.compile(r'^[A-Z]{5}$')
USERNAME_RE = re.compile(r'^[A-Za-z0-9]{3,20}$')

# What follows people from one device to another: what the browser keeps under the same
# names after "ts-". The browser's side is js/sync.js
FINISHED = {'bg-finished', 'chess-finished', 'cribbage-finished', 'durak-finished', 'go-finished', 'hanafuda-finished'}
LEARN = {f'learn-{g}' for g in ('mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak')}
SOLVED = {'chess-solved'}
PLAYED = {'played'}          # which game, and when it ended. Only the server uses this
GAMES = tuple(sorted(g[6:] for g in LEARN))
SETTINGS = {'bg-prefs', 'bg-score', 'cribbage-prefs', 'hanafuda-prefs', 'go-prefs', 'chess-prefs', 'durak-prefs', 'mahjong-prefs', 'mj-coach'}

TABLES = '''
CREATE TABLE IF NOT EXISTS people (id INTEGER PRIMARY KEY AUTOINCREMENT, mail TEXT UNIQUE NOT NULL, username TEXT NOT NULL, handle TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL, picture TEXT NOT NULL, since TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, seen INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS sessions_person ON sessions (person);
CREATE TABLE IF NOT EXISTS mails (day INTEGER PRIMARY KEY, n INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS counts (day TEXT, what TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, what));
CREATE TABLE IF NOT EXISTS owner (person INTEGER PRIMARY KEY REFERENCES people ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS kept (person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, what TEXT NOT NULL, at INTEGER NOT NULL, body TEXT NOT NULL, rev INTEGER NOT NULL, PRIMARY KEY (person, what, at));
CREATE TABLE IF NOT EXISTS friends (person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, friend INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, PRIMARY KEY (person, friend)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS friends_friend ON friends (friend);
CREATE TABLE IF NOT EXISTS asks (person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, whom INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, day INTEGER NOT NULL, refused INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (person, whom)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS asks_whom ON asks (whom);
CREATE TABLE IF NOT EXISTS blocks (person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, whom INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, PRIMARY KEY (person, whom)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS blocks_whom ON blocks (whom);
CREATE TABLE IF NOT EXISTS social (person INTEGER PRIMARY KEY REFERENCES people ON DELETE CASCADE, link TEXT UNIQUE NOT NULL, findable INTEGER NOT NULL DEFAULT 1, online INTEGER NOT NULL DEFAULT 1, last TEXT);
CREATE TABLE IF NOT EXISTS together (one INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, two INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, ref TEXT NOT NULL,
  game TEXT NOT NULL, won INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY (one, two, ref)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS together_two ON together (two);
CREATE TABLE IF NOT EXISTS revs (person INTEGER PRIMARY KEY REFERENCES people ON DELETE CASCADE, rev INTEGER NOT NULL);
'''


class Refused(Exception):
    """An answer other than yes: a word the page understands, and its HTTP status."""
    def __init__(self, why, status=400):
        super().__init__(why)
        self.why, self.status = why, status


class Limits:
    """How often something was done lately. Kept in memory only."""
    def __init__(self, clock):
        self.clock, self.seen = clock, {}

    def ok(self, who, rules):
        """Count one more, unless that would break a rule: at most N in so many seconds."""
        now = self.clock()
        longest = max(s for _, s in rules)
        if len(self.seen) >= MAX_COUNTED and who not in self.seen:
            self.seen = {k: v for k, v in self.seen.items() if now - v[-1] < HOUR}
            if len(self.seen) >= MAX_COUNTED:  # forget the quarter that has been quiet longest, rather than turn everybody away
                for k in sorted(self.seen, key=lambda k: self.seen[k][-1])[:MAX_COUNTED // 4]:
                    del self.seen[k]
        times = [t for t in self.seen.get(who, ()) if now - t < longest]
        if any(sum(now - t < s for t in times) >= n for n, s in rules):
            return False
        self.seen[who] = times + [now]
        return True

    def over(self, who, rules):
        """Whether one more would break a rule, without counting it."""
        now = self.clock()
        return any(sum(now - t < s for t in self.seen.get(who, ())) >= n for n, s in rules)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def connection(ip):
    """One household: an IPv4 address, or the first half of an IPv6 one."""
    try:
        a = ipaddress.ip_address(ip)
        return str(ipaddress.ip_network(f'{a}/64', strict=False)) if a.version == 6 else str(a)
    except ValueError:
        return 'unknown'


def area(ip):
    """The same, but wider for IPv6, where one person may have thousands of connections to choose from."""
    c = connection(ip)
    return str(ipaddress.ip_network(c).supernet(new_prefix=48)) if ':' in c else c


def whole(n, most):
    return type(n) is int and 0 <= n <= most


def tidy(m):
    """One thing a browser wants kept: (what, when, value), or None if it is not what it should be."""
    if not isinstance(m, dict) or not isinstance(m.get('what'), str):
        return None
    what, at, v = m['what'], 0, m.get('body')
    if what in FINISHED:
        if not isinstance(v, dict) or not whole(v.get('when'), 2 ** 53) or not v['when']:
            return None
        at, most = v['when'], MAX_GAME
    elif what in PLAYED:
        if not isinstance(v, dict) or not whole(v.get('when'), 2 ** 53) or not v['when'] or v.get('game') not in GAMES:
            return None
        v, at, most = {'when': v['when'], 'game': v['game']}, v['when'], MAX_BODY
    elif what in LEARN:
        if not isinstance(v, dict) or not isinstance(v.get('done'), list) or len(v['done']) > 100 or not all(whole(i, 99) for i in v['done']) or not whole(v.get('at'), 100):
            return None
        v, most = {'at': v['at'], 'done': sorted(set(v['done'])), 'rest': v.get('rest') is True}, MAX_BODY
    elif what in SOLVED:
        if not isinstance(v, list) or len(v) > 200 or not all(isinstance(i, str) and len(i) <= 40 for i in v):
            return None
        most = 60000
    elif what in SETTINGS:
        if not isinstance(v, str):
            return None
        most = MAX_BODY
    else:
        return None
    try:
        return (what, at, v) if len(pack(v)) <= most else None
    except (ValueError, RecursionError):
        return None  # numbers that JSON does not have, or nested without end


def pack(v):
    return json.dumps(v, separators=(',', ':'), allow_nan=False)


def clean_name(name):
    if not isinstance(name, str):
        raise Refused('name')
    name = unicodedata.normalize('NFC', name[:200]).replace("'", '’')
    name = ''.join(' ' if c.isspace() else c for c in name)
    # what the games take out of names too, and anything that cannot be seen or turns text around
    name = ''.join(c for c in name if c not in '<>&"`' and unicodedata.category(c)[0] != 'C')
    name = ' '.join(name.split())[:16].strip()
    if not any(unicodedata.category(c)[0] in 'LNPS' for c in name):
        raise Refused('name')
    return name


class NoTables:
    """Who is at which table. server.py knows, and puts its own answers here.
    These may be asked while the accounts are locked, so they must never wait for them."""
    def at(self, room, person):
        """Is this account at that table now?"""
        return False

    def who(self, room, peer, person):
        """The account of one browser at that table, also after it has left, or None. Only if this person was there with it."""
        return None


class Accounts:
    def __init__(self, folder, send, clock=time.time):
        self.clock, self.send = clock, send
        self.lock = threading.Lock()
        self.tickets = {}      # digest of a browser's ticket -> its code, while it is signing in
        self.limits = Limits(clock)
        self.asked = Limits(clock)  # for codes, apart from the rest so that nothing else can crowd them out
        self.tables = NoTables()
        self.invites = {}      # (from, to) -> {'game', 'room', 'until', 'no'}
        self.said = {}         # (room, game, id, two accounts) -> (who reported it, who won, until)
        self.near = {}         # account -> (when it was last heard from, what it was doing)
        path = os.path.join(folder, 'accounts.db')
        os.close(os.open(path, os.O_RDWR | os.O_CREAT, 0o600))  # for the owner's eyes only, from the first moment
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.execute('PRAGMA foreign_keys = ON')
        self.db.execute('PRAGMA secure_delete = ON')  # what is deleted is written over
        self.db.executescript(TABLES)
        path = os.path.join(folder, 'accounts.key')
        if not os.path.exists(path):
            if self.count():
                raise OSError('accounts.key is missing, and without it nobody could sign in to the accounts there are')
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as f:
                f.write(secrets.token_urlsafe(48))
        with open(path) as f:
            self.key = f.read().strip().encode()
        if len(self.key) < 32:
            raise OSError('accounts.key is damaged')

    def close(self):
        with self.lock:
            self.db.close()

    def count(self):
        with self.lock:
            return self.db.execute('SELECT COUNT(*) FROM people').fetchone()[0]

    def add(self, what):
        """Count something that happened, without saying to whom."""
        self.db.execute('INSERT INTO counts VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', (self.day(), what))

    def day(self, back=0):
        return time.strftime('%Y-%m-%d', time.localtime(self.clock() - back * DAY))

    def fingerprint(self, email):
        return hmac.new(self.key, email.encode(), hashlib.sha256).hexdigest()

    # ---- signing in ----
    def ask(self, email, ip, again=False, ours=False):
        """Send a code. Returns the ticket that ties it to this browser, and whether the code only
        went out if the address has an account. The answer never tells whether it has one."""
        email = email.strip().lower() if isinstance(email, str) else ''
        if len(email) > 200 or not EMAIL_RE.fullmatch(email):
            raise Refused('address')
        mail = self.fingerprint(email)
        code, ticket = f'{secrets.randbelow(10 ** 6):06d}', secrets.token_urlsafe(32)
        with self.lock:
            now = self.clock()
            home = self.fingerprint(connection(ip))
            rules = ('area ' + self.fingerprint(area(ip)), PER_AREA), ('ip ' + home, PER_CONNECTION), (f'to {mail} {home}', PER_ADDRESS), ('to ' + mail, PER_ADDRESS_ALL)
            if any(self.asked.over(*r) for r in rules):  # what is refused does not count against anybody
                raise Refused('often', 429)
            for r in rules:
                self.asked.ok(*r)
            day = int(now // DAY)
            used = (self.db.execute('SELECT n FROM mails WHERE day = ?', (day,)).fetchone() or (0,))[0]
            if used >= MAILS_A_DAY:
                with self.db:
                    self.add('full')
                raise Refused('full', 503)
            known = used >= MAILS_NEW
            sends = not known or bool(self.db.execute('SELECT 1 FROM people WHERE mail = ?', (mail,)).fetchone())
            with self.db:
                self.db.execute('DELETE FROM mails WHERE day < ?', (day,))
                if sends:
                    self.db.execute('INSERT INTO mails VALUES (?, 1) ON CONFLICT DO UPDATE SET n = n + 1', (day,))
                else:
                    self.add('full')
                if not again and not ours:
                    self.add('asked')
            self.tickets = {k: t for k, t in self.tickets.items() if t['until'] > now}
            self.tickets[digest(ticket)] = {'mail': mail, 'code': code, 'tries': 0, 'until': now + CODE_SECONDS, 'right': False}
        if known:  # not waiting for the email, or the time it takes would tell who has an account
            if sends:
                threading.Thread(target=self.post, args=(email, code), daemon=True).start()
        elif not self.post(email, code):
            self.forget(ticket)
            raise Refused('mail', 502)
        return ticket, known

    def post(self, email, code):
        try:
            self.send(email, code)
            return True
        except Exception as err:  # whatever went wrong, the address must not reach the log
            print(f'A sign-in code could not be sent: {type(err).__name__} {getattr(err, "code", "")}', flush=True)
        with self.lock, self.db:
            self.add('failed')
        return False

    def forget(self, ticket):
        with self.lock:
            self.tickets.pop(digest(ticket or ''), None)

    def ticket(self, ticket, right):
        t = self.tickets.get(digest(ticket or ''))
        return t if t and t['until'] > self.clock() and t['right'] == right else None

    def enter(self, ticket, code, ours=False):
        """A right code gives a session token, or None when the address is new here."""
        with self.lock:
            t = self.ticket(ticket, False)
            if not t:
                raise Refused('old')
            t['tries'] += 1
            right = isinstance(code, str) and code.isascii() and hmac.compare_digest(code.encode(), t['code'].encode())
            if not right:
                if t['tries'] >= TRIES:
                    del self.tickets[digest(ticket)]
                    raise Refused('old')
                raise Refused('code')
            row = self.db.execute('SELECT id FROM people WHERE mail = ?', (t['mail'],)).fetchone()
            if not ours:
                with self.db:
                    self.add('back' if row else 'new')
            if row:
                del self.tickets[digest(ticket)]
                return self.session(row[0])
            t.update(right=True, until=self.clock() + NEW_SECONDS)
            return None

    def waiting(self, ticket):
        with self.lock:
            return bool(self.ticket(ticket, False))

    def newcomer(self, ticket):
        with self.lock:
            return bool(self.ticket(ticket, True))

    def session(self, person):
        token, now = secrets.token_urlsafe(32), int(self.clock())
        with self.db:
            self.db.execute('DELETE FROM sessions WHERE seen < ?', (now - SESSION_SECONDS,))
            self.db.execute('INSERT INTO sessions VALUES (?, ?, ?)', (digest(token), person, now))
            self.db.execute('DELETE FROM sessions WHERE person = ? AND token NOT IN (SELECT token FROM sessions WHERE person = ? ORDER BY seen DESC, token = ? DESC LIMIT ?)',
                            (person, person, digest(token), MAX_SESSIONS))
        return token

    # ---- profiles ----
    @staticmethod
    def profile(m):
        username, picture = m.get('username'), m.get('picture')
        if not isinstance(username, str) or not USERNAME_RE.fullmatch(username):
            raise Refused('username')
        if username.lower() in RESERVED:
            raise Refused('taken', 409)
        if picture not in PICTURES:
            raise Refused('picture')
        return username, username.lower(), clean_name(m.get('name')), picture

    def create(self, ticket, m, ours=False):
        with self.lock:
            t = self.ticket(ticket, True)
            if not t:
                raise Refused('old')
            if m.get('age') is not True:
                raise Refused('age')
            values = self.profile(m)
            try:
                with self.db:
                    person = self.db.execute('INSERT INTO people (mail, username, handle, name, picture, since) VALUES (?, ?, ?, ?, ?, ?)',
                                             (t['mail'], *values, time.strftime('%Y-%m', time.gmtime(self.clock())))).lastrowid
                    if not ours:
                        self.add('made')
            except sqlite3.IntegrityError:
                if self.db.execute('SELECT 1 FROM people WHERE mail = ?', (t['mail'],)).fetchone():
                    raise Refused('old') from None  # made in another browser a moment ago
                raise Refused('taken', 409) from None
            del self.tickets[digest(ticket)]
            return self.session(person)

    def who(self, token, visit=True):
        """The account of this session token, or None. Says too whether the cookie is due a renewal,
        which a visit then counts as: whoever calls it a visit must send the cookie again."""
        if not token or len(token) > 100:
            return None, False
        with self.lock:
            now, key = int(self.clock()), digest(token)
            row = self.db.execute('SELECT person, seen FROM sessions WHERE token = ?', (key,)).fetchone()
            if not row or now - row[1] > SESSION_SECONDS:
                return None, False
            due = visit and now - row[1] > DAY
            if due:
                with self.db:
                    self.db.execute('UPDATE sessions SET seen = ? WHERE token = ?', (now, key))
            return row[0], due

    def me(self, person):
        with self.lock:
            row = self.db.execute('SELECT name, username, picture, since FROM people WHERE id = ?', (person,)).fetchone()
            owner = self.owns(person)
        # id: for the browser to know whose games it holds. It says nothing about the account
        return {'id': self.fingerprint(f'account {person}')[:16], **dict(zip(('name', 'username', 'picture', 'since'), row)), **({'owner': True} if owner else {})} if row else None

    def change(self, person, m):
        values = self.profile(m)
        with self.lock:
            if not self.limits.ok(f'write {person}', WRITES):
                raise Refused('slow', 429)
            try:
                with self.db:
                    self.db.execute('UPDATE people SET username = ?, handle = ?, name = ?, picture = ? WHERE id = ?', (*values, person))
            except sqlite3.IntegrityError:
                raise Refused('taken', 409) from None

    # ---- games, lessons and settings on every device ----
    def sync(self, person, rev, put):
        """Keep what a browser brings, and return what it has not seen: everything changed after rev,
        apart from what it brought itself. Finished games only ever add up, and so do lessons
        done; of the rest the last to arrive counts."""
        put = [t for t in map(tidy, put) if t]
        with self.lock:
            if not self.limits.ok(f'sync {person}', SYNCS):
                raise Refused('slow', 429)
            q = lambda sql, *a: self.db.execute(sql, a)
            with self.db:
                last = (q('SELECT rev FROM revs WHERE person = ?', person).fetchone() or (0,))[0]
                if rev > last:
                    return {'again': True}  # this is an older copy than the browser knew: it should bring everything
                now, own = last, set()
                for what, at, v in put:
                    old = q('SELECT body FROM kept WHERE person = ? AND what = ? AND at = ?', person, what, at).fetchone()
                    if old and what in FINISHED | PLAYED:
                        continue
                    new = v
                    if old and what in LEARN:
                        new = {**v, 'done': sorted({*v['done'], *json.loads(old[0])['done']})}
                    elif old and what in SOLVED:
                        new = list(dict.fromkeys([*json.loads(old[0]), *v]))[-200:]
                    if new == v:
                        own.add((what, at))
                    if not old or pack(new) != old[0]:
                        now = last + 1
                        q('INSERT INTO kept VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET body = excluded.body, rev = excluded.rev', person, what, at, pack(new), now)
                    elif new != v:
                        q('UPDATE kept SET rev = ? WHERE person = ? AND what = ? AND at = ?', last + 1, person, what, at)
                        now = last + 1  # nothing new, but this browser has less than there is
                if now > last:
                    q('INSERT INTO revs VALUES (?, ?) ON CONFLICT DO UPDATE SET rev = excluded.rev', person, now)
                    for what in {w for w, _, _ in put} & (FINISHED | PLAYED):
                        q('DELETE FROM kept WHERE person = ? AND what = ? AND at NOT IN (SELECT at FROM kept WHERE person = ? AND what = ? ORDER BY at DESC LIMIT ?)', person, what, person, what, PLAYED_KEPT if what in PLAYED else GAMES_KEPT)
                    size = q('SELECT SUM(LENGTH(body)) FROM kept WHERE person = ?', person).fetchone()[0]
                    for what, at, n in q('SELECT what, at, LENGTH(body) FROM kept WHERE person = ? AND at > 0 ORDER BY at', person).fetchall():
                        if size <= MAX_KEPT:
                            break
                        q('DELETE FROM kept WHERE person = ? AND what = ? AND at = ?', person, what, at)
                        size -= n
            rows = q("SELECT what, at, body FROM kept WHERE person = ? AND rev > ? AND what != 'played' ORDER BY what, at", person, rev).fetchall()
        return {'rev': now, 'rows': [{'what': w, 'body': b} for w, at, b in rows if (w, at) not in own]}

    def leave(self, token):
        with self.lock, self.db:
            self.db.execute('DELETE FROM sessions WHERE token = ?', (digest(token),))

    def delete(self, person, ours=False):
        with self.lock, self.db:
            self.db.execute('DELETE FROM people WHERE id = ?', (person,))  # the rest goes with it
            self.near.pop(person, None)
            self.invites = {k: v for k, v in self.invites.items() if person not in k}
            if not ours:
                self.add('left')

    # ---- friends ----
    # Somebody who has blocked you looks to you like nobody at all, and a refused request like
    # one that is still waiting.
    def q(self, sql, *a):
        return self.db.execute(sql, a)

    def one(self, sql, *a):
        return self.db.execute(sql, a).fetchone()

    def today(self):
        return int(self.clock() // DAY)

    def social(self, person):
        """(link, findable, online, last)"""
        row = self.one('SELECT link, findable, online, last FROM social WHERE person = ?', person)
        if not row:
            row = secrets.token_urlsafe(16), 1, 1, None
            with self.db:
                self.q('INSERT INTO social (person, link) VALUES (?, ?)', person, row[0])
        return row

    def card(self, person):
        return dict(zip(('username', 'name', 'picture'), self.one('SELECT username, name, picture FROM people WHERE id = ?', person)))

    def between(self, me, other):
        if me == other:
            return 'you'
        if self.one('SELECT 1 FROM blocks WHERE person = ? AND whom = ?', me, other):
            return 'blocked'
        if self.one('SELECT 1 FROM friends WHERE person = ? AND friend = ?', me, other):
            return 'friend'
        old = self.today() - ASK_DAYS
        if self.one('SELECT 1 FROM asks WHERE person = ? AND whom = ? AND NOT refused AND day > ?', other, me, old):
            return 'asks'
        if self.one('SELECT 1 FROM asks WHERE person = ? AND whom = ? AND day > ?', me, other, old):
            return 'asked'
        return 'none'

    def seek(self, me, username):
        """The account with exactly this username, as far as this person may know."""
        row = isinstance(username, str) and len(username) <= 21 and self.one('SELECT id FROM people WHERE handle = ?', username.strip().lstrip('@').lower())
        if not row or self.one('SELECT 1 FROM blocks WHERE person = ? AND whom = ?', row[0], me):
            raise Refused('nobody', 404)
        return row[0]

    def linked(self, link):
        row = isinstance(link, str) and self.one('SELECT person FROM social WHERE link = ?', link[:100])
        if not row:
            raise Refused('link', 404)
        return row[0]

    def look(self, me, m, ip):
        """Who a username or a friend link belongs to. A link may be opened by somebody not signed in."""
        with self.lock:
            if 'link' in m:
                if not self.limits.ok('link ' + self.fingerprint(connection(ip)), LINKS):
                    raise Refused('slow', 429)
                other = self.linked(m['link'])
                if me and self.one('SELECT 1 FROM blocks WHERE person = ? AND whom = ?', other, me):
                    raise Refused('link', 404)
                return {'person': {**self.card(other), 'how': self.between(me, other) if me else 'none'}}
            if not me:
                raise Refused('out', 401)
            if not self.limits.ok(f'look {me}', LOOKS):
                raise Refused('slow', 429)
            other = self.seek(me, m.get('username'))
            how = self.between(me, other)
            if how == 'none' and not self.social(other)[1]:
                raise Refused('nobody', 404)
            return {'person': {**self.card(other), 'how': how}}

    def join(self, a, b):
        for p in (a, b):
            if self.one('SELECT COUNT(*) FROM friends WHERE person = ?', p)[0] >= MAX_FRIENDS:
                raise Refused('many', 409)
        self.q('DELETE FROM asks WHERE (person = ? AND whom = ?) OR (person = ? AND whom = ?)', a, b, b, a)
        self.q('INSERT OR IGNORE INTO friends VALUES (?, ?), (?, ?)', a, b, b, a)

    def part(self, a, b):
        self.q('DELETE FROM friends WHERE (person = ? AND friend = ?) OR (person = ? AND friend = ?)', a, b, b, a)
        self.q('DELETE FROM together WHERE one = ? AND two = ?', min(a, b), max(a, b))
        self.invites.pop((a, b), None)
        self.invites.pop((b, a), None)

    def befriend(self, me, what, m):
        """Everything that changes something between two people."""
        with self.lock:
            if not self.limits.ok(f'write {me}', WRITES):
                raise Refused('slow', 429)
            with self.db:
                self.q('DELETE FROM asks WHERE day <= ?', self.today() - ASK_DAYS)
                if what == 'befriend':
                    other = self.linked(m.get('link'))
                    if self.one('SELECT 1 FROM blocks WHERE person = ? AND whom = ?', other, me):
                        raise Refused('link', 404)
                    if other != me:
                        self.q('DELETE FROM blocks WHERE person = ? AND whom = ?', me, other)
                        self.join(me, other)
                    return
                if what == 'unblock':  # even somebody who has blocked you as well
                    other = isinstance(m.get('username'), str) and self.one('SELECT id FROM people WHERE handle = ?', m['username'].lower())
                    if other:
                        self.q('DELETE FROM blocks WHERE person = ? AND whom = ?', me, other[0])
                    return
                other = self.beside(me, m) if 'peer' in m and what in ('ask', 'answer') else self.seek(me, m.get('username'))
                how = self.between(me, other)
                if how == 'you':
                    raise Refused('yourself', 409)
                if how == 'none' and not (what == 'ask' and 'peer' in m) and not self.social_findable(other):  # blocking would show their name and picture
                    raise Refused('nobody', 404)
                if what == 'ask':
                    if how == 'asks':
                        self.join(me, other)
                    elif how == 'none':
                        if self.one('SELECT COUNT(*) FROM asks WHERE person = ?', me)[0] >= MAX_ASKED:
                            raise Refused('asked', 409)
                        if self.one('SELECT COUNT(*) FROM asks WHERE whom = ? AND NOT refused', other)[0] >= MAX_ASKS:
                            raise Refused('busy', 409)
                        self.q('INSERT INTO asks (person, whom, day) VALUES (?, ?, ?)', me, other, self.today())
                elif what == 'answer' and how == 'asks':
                    if m.get('yes') is True:
                        self.join(me, other)
                    else:
                        self.q('UPDATE asks SET refused = 1, day = ? WHERE person = ? AND whom = ?', self.today(), other, me)
                elif what == 'unfriend':
                    self.part(me, other)
                elif what == 'block':
                    self.part(me, other)
                    self.q('DELETE FROM asks WHERE (person = ? AND whom = ?) OR (person = ? AND whom = ?)', me, other, other, me)
                    self.q('INSERT OR IGNORE INTO blocks VALUES (?, ?)', me, other)

    # ---- at a table together ----
    def beside(self, me, m):
        """The account of somebody at the same table."""
        room, peer = m.get('room'), m.get('peer')
        other = isinstance(room, str) and isinstance(peer, str) and self.tables.at(room, me) and self.tables.who(room, peer, me)
        if not other or not self.one('SELECT 1 FROM people WHERE id = ?', other) or self.one('SELECT 1 FROM blocks WHERE person = ? AND whom = ?', other, me):
            raise Refused('nobody', 404)
        return other

    def faces(self, ids, met=None):
        """What each browser at a table may know of the others. ids: browser -> account or None.
        met: browser -> those it was there with, if not all."""
        told = {}
        with self.lock:
            cards = {p: self.card(p) for p in set(ids.values()) if p and self.one('SELECT 1 FROM people WHERE id = ?', p)}
            for viewer, me in ids.items():
                seen = told[viewer] = {}
                for peer, p in ids.items():
                    if peer == viewer or p not in cards or (met is not None and peer not in met.get(viewer, ())):
                        continue
                    f = {k: cards[p][k] for k in ('name', 'picture')}
                    if me in cards:
                        if self.one('SELECT 1 FROM blocks WHERE (person = ? AND whom = ?) OR (person = ? AND whom = ?)', me, p, p, me):
                            continue
                        f['how'] = self.between(me, p)
                        if f['how'] == 'friend':
                            f['username'] = cards[p]['username']
                    seen[peer] = f
        return told

    def invitation(self, a, b):
        """The invitation from a to b, if it still stands: a is still at the table."""
        i = self.invites.get((a, b))
        if not i:
            return None
        if i['until'] <= self.clock():
            del self.invites[a, b]
            return None
        return i if self.tables.at(i['room'], a) else None

    def invite(self, me, what, m):
        with self.lock:
            if what == 'uninvite':
                self.invites = {k: v for k, v in self.invites.items() if k[0] != me or v['no']}  # a no still stands
                return
            if what == 'decline':
                row = isinstance(m.get('username'), str) and self.one('SELECT id FROM people WHERE handle = ?', m['username'].lower())
                if row and (row[0], me) in self.invites:
                    self.invites[row[0], me]['no'] = True
                return
            other = self.seek(me, m.get('username'))
            if self.between(me, other) != 'friend':
                raise Refused('nobody', 404)
            game, room = m.get('game'), m.get('room')
            if game not in GAMES or not isinstance(room, str) or not ROOM_RE.fullmatch(room) or not self.tables.at(room, me):
                raise Refused('table', 409)
            now, old = self.clock(), self.invites.get((me, other))
            if old and old['no'] and old['until'] > now:
                return  # they have said no: leave them alone for a while
            if not self.limits.ok(f'invite {me}', INVITES):
                raise Refused('slow', 429)
            self.invites = {k: v for k, v in self.invites.items() if v['until'] > now}
            self.invites[me, other] = {'game': game, 'room': room, 'until': now + INVITE_SECONDS, 'no': False}

    def result(self, me, m):
        """Kept once both friends have reported the same."""
        room, game, ident, others = m.get('room'), m.get('game'), m.get('id'), m.get('with')
        if not isinstance(room, str) or game not in GAMES or not isinstance(ident, str) or not 0 < len(ident) <= 60 or not isinstance(others, list) or len(others) > 3:
            raise Refused('bad message')
        with self.lock:
            if not self.limits.ok(f'result {me}', RESULTS):
                raise Refused('slow', 429)
            now = self.clock()
            self.said = {k: v for k, v in self.said.items() if v[2] > now}
            for one in others:
                if not isinstance(one, list) or len(one) != 2 or not isinstance(one[0], str) or one[1] not in ('me', 'them', ''):
                    raise Refused('bad message')
                other = self.tables.at(room, me) and self.tables.who(room, one[0], me)
                if not other or self.between(me, other) != 'friend':
                    continue
                pair, won = (min(me, other), max(me, other)), {'me': me, 'them': other, '': 0}[one[1]]
                key = room, game, ident, pair
                before = self.said.pop(key, None)
                if not before or before[0] == me:
                    self.said[key] = me, won, now + AGREE_SECONDS
                elif before[1] == won and self.one('SELECT COUNT(*) FROM together WHERE one = ? AND two = ?', *pair)[0] < MAX_TOGETHER:
                    with self.db:
                        self.q('INSERT OR IGNORE INTO together VALUES (?, ?, ?, ?, ?, ?)', *pair, digest(f'{room} {game} {ident}')[:16], game, won, self.day())

    def together(self, me, other):
        """The games these two friends have finished against each other."""
        rows = self.q('SELECT game, SUM(won = ?), SUM(won = ?), SUM(won = 0) FROM together WHERE one = ? AND two = ? GROUP BY game ORDER BY COUNT(*) DESC, game', me, other, min(me, other), max(me, other))
        return [dict(zip(('game', 'won', 'lost', 'neither'), r)) for r in rows]

    def social_findable(self, person):
        row = self.one('SELECT findable FROM social WHERE person = ?', person)
        return not row or bool(row[0])

    def choose(self, me, m):
        with self.lock:
            if not self.limits.ok(f'write {me}', WRITES):
                raise Refused('slow', 429)
            self.social(me)
            with self.db:
                for k in ('findable', 'online'):
                    if isinstance(m.get(k), bool):
                        self.q(f'UPDATE social SET {k} = ? WHERE person = ?', int(m[k]), me)

    def relink(self, me):
        with self.lock:
            if not self.limits.ok(f'write {me}', WRITES):
                raise Refused('slow', 429)
            self.social(me)
            with self.db:
                self.q('UPDATE social SET link = ? WHERE person = ?', secrets.token_urlsafe(16), me)

    def here(self, me, m):
        """A sign of life. Returns how many people wait for an answer, and whether you have friends.
        With "away" the page is open but not looked at: it is told the same, and you are not here."""
        game = m.get('game') if m.get('game') in GAMES else ''
        with self.lock:
            now, day = self.clock(), self.day()
            if m.get('away') is not True:
                self.near[me] = now, (game, 'learn' if m.get('page') == 'learn' else 'play' if m.get('page') == 'play' else '')
            if len(self.near) > 1000:
                self.near = {k: v for k, v in self.near.items() if now - v[0] < HERE_SECONDS}
            if m.get('away') is not True and self.social(me)[3] != day:
                with self.db:
                    self.q('UPDATE social SET last = ? WHERE person = ?', day, me)
            return {'waiting': self.one('SELECT COUNT(*) FROM asks WHERE whom = ? AND NOT refused AND day > ?', me, self.today() - ASK_DAYS)[0],
                    'friends': bool(self.one('SELECT 1 FROM friends WHERE person = ? LIMIT 1', me)),
                    'invites': [{**self.card(a), 'game': i['game'], 'room': i['room']} for a, b in list(self.invites) if b == me
                                for i in [self.invitation(a, me)] if i and not i['no'] and not self.tables.at(i['room'], me)]}

    def finished(self, person):
        """How many games of each kind somebody has finished."""
        n = dict(self.q("SELECT json_extract(body, '$.game'), COUNT(*) FROM kept WHERE person = ? AND what = 'played' GROUP BY 1", person))
        for what, k in self.q("SELECT what, COUNT(*) FROM kept WHERE person = ? AND at > 0 AND what != 'played' GROUP BY what", person):
            g = what[:-9].replace('bg', 'backgammon')  # finished before games were counted
            n[g] = max(n.get(g, 0), k)
        return n

    def favourites(self, person):
        """The three they have finished most of, for their friends."""
        return [{'game': g, 'n': k} for g, k in sorted(self.finished(person).items(), key=lambda x: (-x[1], x[0]))[:3]]

    def company(self, me):
        """All that the page about you says about other people."""
        with self.lock:
            link, findable, online, _ = self.social(me)
            now, since, friends = self.clock(), self.today() - ASK_DAYS, []
            for (p,) in self.q('SELECT friend FROM friends WHERE person = ?', me).fetchall():
                f = {**self.card(p), 'favourites': self.favourites(p), 'together': self.together(me, p)}
                sent = self.invitation(me, p)
                if sent:
                    f['invited'] = 'no' if sent['no'] else 'yes'
                _, _, shown, last = self.social(p)
                if shown:
                    at, doing = self.near.get(p, (0, None))
                    if now - at < HERE_SECONDS:
                        f.update(here=True, game=doing[0], page=doing[1])
                    elif last:
                        f['last'] = last
                friends.append(f)
            cards = lambda sql, *a: [self.card(p) for (p,) in self.q(sql, *a).fetchall()]
            return {'friends': sorted(friends, key=lambda f: (not f.get('here'), f['name'].lower())),
                    'asks': cards('SELECT person FROM asks WHERE whom = ? AND NOT refused AND day > ? ORDER BY day', me, since),
                    # asked at a table, without knowing the username of somebody who does not want to be found by it
                    'asked': [c if self.social_findable(p) else {**c, 'username': ''} for (p,) in self.q('SELECT whom FROM asks WHERE person = ? AND day > ? ORDER BY day', me, since).fetchall() for c in [self.card(p)]],
                    'blocked': cards('SELECT whom FROM blocks WHERE person = ?', me),
                    'link': link, 'findable': bool(findable), 'online': bool(online), 'favourites': self.favourites(me), 'finished': self.finished(me)}

    # ---- for the owner ----
    def owns(self, person):
        return bool(person and self.db.execute('SELECT 1 FROM owner WHERE person = ?', (person,)).fetchone())

    def claim(self, person):
        """The first to ask, with the private link, is the owner. After that the link cannot change it."""
        with self.lock, self.db:
            self.db.execute('INSERT INTO owner SELECT ? WHERE NOT EXISTS (SELECT 1 FROM owner)', (person,))
            if not self.owns(person):
                raise Refused('claimed', 409)

    def find(self, text):
        """Accounts whose username begins like this, or all of them. The newest come first."""
        text = text.strip().lstrip('@').lower() if isinstance(text, str) else ''
        if text and not re.fullmatch(r'[a-z0-9]{1,20}', text):
            return []
        with self.lock:
            rows = self.db.execute('''SELECT p.username, p.name, p.picture, p.since, MAX(s.seen), COUNT(s.token), p.id IN (SELECT person FROM owner) FROM people p LEFT JOIN sessions s ON s.person = p.id
                                      WHERE p.handle GLOB ? GROUP BY p.id ORDER BY p.id DESC''', (text + '*',)).fetchall()
        return [{'username': u, 'name': n, 'picture': pic, 'since': since, 'seen': seen and time.strftime('%Y-%m-%d', time.localtime(seen)), 'devices': d, **({'owner': True} if o else {})} for u, n, pic, since, seen, d, o in rows]

    def someone(self, username):
        with self.lock:
            row = self.db.execute('SELECT id FROM people WHERE handle = ?', (username.lower() if isinstance(username, str) else '',)).fetchone()
        if not row:
            raise Refused('nobody', 404)
        return row[0]

    def rename(self, username):
        """Take away an offensive name. They can choose another."""
        person = self.someone(username)
        with self.lock:
            while True:
                n = secrets.randbelow(900000) + 100000
                try:
                    with self.db:
                        self.db.execute('UPDATE people SET username = ?, handle = ?, name = ? WHERE id = ?', (f'player{n}', f'player{n}', 'Player', person))
                    return f'player{n}'
                except sqlite3.IntegrityError:
                    pass  # taken: draw again

    def report(self, days=30):
        now = self.clock()
        with self.lock:
            q = lambda sql, *a: self.db.execute(sql, a).fetchall()
            made = dict(q("SELECT day, n FROM counts WHERE what = 'made' AND day >= ?", self.day(days - 1)))
            sums = dict(q('SELECT what, SUM(n) FROM counts WHERE day >= ? GROUP BY what', self.day(days - 1)))
            sent = q('SELECT n FROM mails WHERE day = ?', int(now // DAY))
            return {
                'all': q('SELECT COUNT(*) FROM people')[0][0],
                'claimed': bool(q('SELECT 1 FROM owner')),
                'week': q('SELECT COUNT(DISTINCT person) FROM sessions WHERE seen > ?', int(now - 7 * DAY))[0][0],
                'days': [{'day': d, 'made': made.get(d, 0)} for d in (self.day(i) for i in range(days - 1, -1, -1))],
                'steps': {k: sums.get(k, 0) for k in ('asked', 'new', 'back', 'made', 'left')},
                'mails': {'today': sent[0][0] if sent else 0, 'most': MAILS_A_DAY,
                          **{k: q('SELECT COALESCE(SUM(n), 0) FROM counts WHERE what = ? AND day >= ?', k, self.day(1))[0][0] for k in ('failed', 'full')}},
            }

    def data(self, person):
        with self.lock:
            seen = [r[0] for r in self.db.execute('SELECT seen FROM sessions WHERE person = ? ORDER BY seen', (person,))]
            kept = {}
            for what, at, body in self.db.execute('SELECT what, at, body FROM kept WHERE person = ? ORDER BY what, at', (person,)):
                if at:
                    kept.setdefault(what, []).append(json.loads(body))
                else:
                    kept[what] = json.loads(body)
            games = [{'with': u, 'game': g, 'won by': 'you' if w == person else 'them' if w else 'neither', 'day': d} for u, g, w, d in self.db.execute(
                'SELECT p.username, t.game, t.won, t.day FROM together t JOIN people p ON p.id = t.one + t.two - ? WHERE t.one = ? OR t.two = ? ORDER BY t.day', (person, person, person))]
        profile = self.me(person)
        del profile['id']
        c = self.company(person)
        names = lambda k: [p['username'] for p in c[k]]
        people = {'friends': names('friends'), 'requests to you': names('asks'), 'requests from you': [p['username'] or p['name'] for p in c['asked']], 'blocked': names('blocked'), 'friend link': c['link'],
                  'can be found by username': c['findable'], 'friends see when you are here': c['online']}
        return {'profile': profile, 'games, lessons and settings': kept, 'people': people, 'games with friends': games, 'devices': [{'last visit': time.strftime('%Y-%m-%d', time.gmtime(s))} for s in seen],
                'email': 'Not kept. We only have a scrambled form of it, which recognises you when you sign in.'}


class Desk:
    """Requests to /api/me/, answered for the server's Handler."""
    def __init__(self, accounts, secure=True):
        self.accounts = accounts
        # __Host- makes browsers refuse such a cookie from any other site, a neighbouring one included
        self.prefix, self.flags = ('__Host-', '; Secure') if secure else ('', '')

    def cookie(self, name, value, seconds):
        return f'{self.prefix}ts-{name}={value}; Path=/; Max-Age={seconds}; HttpOnly; SameSite=Lax{self.flags}'

    def cookies(self, h):
        found = {}
        for part in h.headers.get('Cookie', '').split(';'):
            k, _, v = part.strip().partition('=')
            found.setdefault(k, v)
        return found.get(f'{self.prefix}ts-in', ''), found.get(f'{self.prefix}ts-code', '')

    @staticmethod
    def ours(h):
        """Only our own pages may change anything."""
        site, origin = h.headers.get('Sec-Fetch-Site'), h.headers.get('Origin')
        if site is not None:
            return site == 'same-origin'
        return bool(origin) and origin.split('://')[-1] == h.headers.get('Host')  # Safari before 16.4

    @staticmethod
    def ip(h):
        # visitors come through the tunnel on this computer, which says who they are
        near = h.client_address[0]
        return h.headers.get('CF-Connecting-IP', near) if near in ('127.0.0.1', '::1') else near

    def get(self, h, what):
        token, ticket = self.cookies(h)
        person, due = self.accounts.who(token, what == '')
        me = person and self.accounts.me(person)
        if what == 'data':
            if not me:
                raise Refused('out', 401)
            return self.accounts.data(person), [], {'Content-Disposition': 'attachment; filename="table-sense.json"'}
        if what == 'friends' and me:
            return self.accounts.company(person), [], {}
        if what:
            raise Refused('out' if what == 'friends' else 'not found', 401 if what == 'friends' else 404)
        if me:
            return {'me': me}, [self.cookie('in', token, SESSION_SECONDS)] if due else [], {}
        return ({'new': True} if self.accounts.newcomer(ticket) else {}), [self.cookie('in', '', 0)] if token else [], {}

    def person(self, h):
        return self.accounts.who(self.cookies(h)[0], False)[0]

    def owner(self, h):
        person = self.person(h)
        return bool(person and (self.accounts.me(person) or {}).get('owner'))

    def manage(self, h, what, key):
        """Requests to /api/owner/. key: whether the private link was used. The link shows the
        numbers and names the owner once; only the owner's own account may touch other accounts."""
        m, a = self.read(h), self.accounts
        if not self.owner(h) and not (key and what == 'claim'):
            raise Refused('not found', 404)
        if what == 'claim':  # let the account signed in here open the page; only with the private link
            person = self.person(h)
            if not key or not person:
                raise Refused('out', 401)
            a.claim(person)
            return {'me': a.me(person)}, [], {}
        if what == 'find':
            return {'people': a.find(m.get('text'))}, [], {}
        if what == 'rename':
            return {'username': a.rename(m.get('username'))}, [], {}
        if what == 'remove':
            person = a.someone(m.get('username'))
            if (a.me(person) or {}).get('owner'):
                raise Refused('yourself', 409)
            a.delete(person)
            return {}, [], {}
        raise Refused('not found', 404)

    def read(self, h, most=MAX_BODY):
        if not self.ours(h):
            raise Refused('not from here', 403)
        try:
            length = int(h.headers.get('Content-Length', '0'))
        except ValueError:
            length = -1
        if not 0 <= length <= most:
            raise Refused('too large', 413)
        try:
            m = json.loads(h.rfile.read(length))
        except (ValueError, RecursionError):
            m = None
        if not isinstance(m, dict):
            raise Refused('bad message')
        return m

    @staticmethod
    def skip(h):
        """Hear a request out without keeping it, or the browser takes the answer for a lost connection."""
        try:
            left = min(int(h.headers.get('Content-Length', '0')), MAX_SYNC)
        except ValueError:
            return
        while left > 0 and (part := h.rfile.read(min(left, 65536))):
            left -= len(part)

    def post(self, h, what):
        a, (token, ticket) = self.accounts, self.cookies(h)
        if what == 'sync':  # much longer than the rest, so first see who it is
            person, due = a.who(token, self.ours(h))
            if not person:
                self.skip(h)
                raise Refused('out', 401)
            m = self.read(h, MAX_SYNC)
            if m.get('id') != a.me(person)['id']:
                raise Refused('other', 409)  # another account was signed in to meanwhile
            if not whole(m.get('rev'), 2 ** 53) or not isinstance(m.get('put'), list):
                raise Refused('bad message')
            return a.sync(person, m['rev'], m['put']), [self.cookie('in', token, SESSION_SECONDS)] if due else [], {}
        m = self.read(h)
        if what == 'code':
            new, known = a.ask(m.get('email'), self.ip(h), a.waiting(ticket), getattr(h, 'ours', bool)())
            a.forget(ticket)  # only the newest code works
            return {'known': True} if known else {}, [self.cookie('code', new, NEW_SECONDS + CODE_SECONDS)], {}
        if what in ('in', 'new'):
            home = getattr(h, 'ours', bool)()
            made = a.enter(ticket, m.get('code'), home) if what == 'in' else a.create(ticket, m, home)
            if not made:
                return {'new': True}, [], {}
            if token:
                a.leave(token)  # whoever was signed in here before
            return {'me': a.me(a.who(made)[0])}, [self.cookie('in', made, SESSION_SECONDS), self.cookie('code', '', 0)], {}
        if what == 'find':
            return a.look(a.who(token, False)[0], m, self.ip(h)), [], {}
        gone = [self.cookie('in', '', 0), self.cookie('code', '', 0)]
        if what == 'out':
            a.leave(token)
            return {}, gone, {}
        if what not in ('change', 'delete', 'here', 'ask', 'answer', 'befriend', 'unfriend', 'block', 'unblock', 'set', 'link', 'invite', 'decline', 'uninvite', 'result'):
            raise Refused('not found', 404)
        person, _ = a.who(token, False)
        if not person:
            raise Refused('out', 401)
        if what == 'delete':
            a.delete(person, getattr(h, 'ours', bool)())
            return {}, gone, {}
        if what == 'here':
            return a.here(person, m), [], {}
        if what in ('invite', 'decline', 'uninvite'):
            a.invite(person, what, m)
            return {}, [], {}
        if what == 'result':
            a.result(person, m)
            return {}, [], {}
        if what != 'change':
            if what == 'set':
                a.choose(person, m)
            elif what == 'link':
                a.relink(person)
            else:
                a.befriend(person, what, m)
                if 'peer' in m:
                    h.table = m.get('room')
            return a.company(person), [], {}
        a.change(person, m)
        return {'me': a.me(person)}, [], {}

    def answer(self, h, what, does=None):
        """(status, answer, cookies, headers) for one request."""
        try:
            return 200, *(does() if does else self.get(h, what) if h.command == 'GET' else self.post(h, what))
        except Refused as err:
            return err.status, {'error': err.why}, [], {}
        except UnicodeError:  # half a letter, which cannot be kept
            return 400, {'error': 'bad message'}, [], {}
        except sqlite3.Error as err:  # a full disk, perhaps
            print(f'Accounts: {err}', flush=True)
            return 503, {'error': 'trouble'}, [], {}


def show(email, code):
    print(f'Sign-in code: {code}', flush=True)


def by_resend(key):
    def send(email, code):
        text = (f'Your code is {code}\n\nType it on the page where you asked for it. It works for 10 minutes.\n\n'
                'If you did not ask to sign in to Table Sense, you can ignore this email.\n')
        body = json.dumps({'from': 'Table Sense <signin@tablesense.twenrick.com>', 'to': [email], 'subject': f'{code} is your Table Sense code', 'text': text}).encode()
        r = urllib.request.Request('https://api.resend.com/emails', body, {'Authorization': f'Bearer {key}', 'Content-Type': 'application/json', 'User-Agent': 'TableSense/1.0'})
        with urllib.request.urlopen(r, timeout=10):
            pass
    return send


def open_desk(folder, show_codes=False):
    """The accounts in this folder, or None when they are not set up or cannot be used."""
    if not os.path.isdir(folder):
        return None
    try:
        send = show
        if not show_codes:
            path = os.path.join(folder, 'resend.key')
            if not os.path.exists(path):
                return None
            with open(path) as f:
                key = f.read().strip()
            if not re.match(r'^[\w-]{10,200}$', key):
                raise OSError('resend.key does not hold a key')
            send = by_resend(key)
        return Desk(Accounts(folder, send), secure=not show_codes)
    except (OSError, sqlite3.Error) as err:
        print(f'No accounts: {err}', flush=True)
        return None
