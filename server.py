#!/usr/bin/env python3
"""Server for Table Sense: the game's files plus a message relay for tables.

The relay knows nothing about mahjong. Browsers at the same table (a "room")
each hold a stream open and receive whatever the others send:

  GET  /api/rooms/CODE/events?key=SECRET   event stream of messages for this browser
       (&host=ID: if the table is empty, keep it for this host, who may come back)
       A page is told {"no": "busy"} when too many tables are open, "many" when too many are
       open from its own connection and "full" when this table has no place left
  POST /api/rooms/CODE/send?key=SECRET     {"msgs": [{"to": ID or null, "data": ...}]}
  POST /api/rooms/CODE/leave?key=SECRET&stream=NAME   this browser is going
  POST /api/rooms/CODE/here?key=SECRET&stream=NAME    the answer to a ping, from a browser
       at a table. One that stops answering has gone: a locked phone or a lost signal does
       not close the connection

  POST /api/rooms/CODE/word?key=SECRET     {"game": NAME}  the host, waiting for friends, gets a word
       that leads to this table, such as CRANE; {"over": true} takes it back
  GET  /api/word/CRANE                     the table a word leads to, for whoever was told it

  POST /api/note     a page was opened, or a game began or ended (tablesense_stats.py)
  GET  /api/stats    the owner's numbers, for the owner's account or whoever has the key
  /api/me/...        accounts (tablesense_accounts.py)

Each browser keeps a secret key. Its public id, the one other browsers see and
address, is derived from the key here, so knowing someone's id is not enough to
act as them. The first browser into a room is its host; the game itself runs
in the host's browser. Only Python's standard library is used.

Usage: server.py [--host 127.0.0.1] [--port 8765] [--dir FOLDER] [--stats FOLDER]
                 [--accounts FOLDER] [--show-codes]
"""
import argparse
import functools
import hashlib
import http.server
import ipaddress
import json
import os
import queue
import re
import secrets
import signal
import socket
import sqlite3
import sys
import threading
import time
from urllib.parse import parse_qs, urlparse

import tablesense_accounts
import tablesense_stats

MAX_ROOMS = 200        # tables open at once
HOUSE_ROOMS = 10       # of them, opened from one connection
AREA_ROOMS = 30        # and from one provider's block of IPv6 connections, which one person may have to themselves
HOUSE_PEERS = 40       # browsers at tables from one connection
MAX_PEERS = 8          # browsers per table
MAX_BODY = 64 * 1024   # bytes per POST
MAX_QUEUE = 600        # messages waiting for one slow browser before it is dropped
MAX_WAITING = 2 * 1024 * 1024  # and how long they may be together
MAX_NOTE = 700         # bytes in a note
MAX_MSGS = 30          # messages per POST (the game sends at most 20)
HOST_MSGS = 250        # messages the host may send per RATE_SECONDS (it runs the game)
GUEST_MSGS = 20        # messages anyone else may send per RATE_SECONDS
JOIN_LIMIT = 10        # new browsers joining one table per RATE_SECONDS
RECONNECT_LIMIT = 10   # times one browser may reconnect per RATE_SECONDS
RATE_SECONDS = 5
IO_TIMEOUT = 30        # seconds a read or write may stall before the connection is closed
PING_SECONDS = 5       # keeps streams alive and notices browsers that left
SILENT_SECONDS = 20    # a browser that has not answered for this long is gone

ROOM_RE = re.compile(r'^/api/rooms/([A-Z]{5})/(events|send|leave|here|word)$')
WORD_RE = re.compile(r'^/api/word/([A-Za-z]{5})$')
LEAVE_SECONDS = 2      # a page that says goodbye may only be reloading: wait this long
KEY_RE = re.compile(r'^[A-Za-z0-9]{20,64}$')
ID_RE = re.compile(r'^[0-9a-f]{16}$')

# Words for tables that wait for a friend: easy to say on the phone and to spell, none that sounds
# like another, and no two a single letter apart, so that a slip does not lead to a stranger. The link to a table keeps its five random letters, so a guess can only
# lead to a table that is waiting, and only for as long as it waits.
WORDS = '''
ACORN ANGEL APPLE APRIL APRON ARROW ASPEN ATLAS BACON BADGE BAGEL BAKER BANJO BASIL BIRCH BISON BLAZE BLOOM
BRICK BROOK BRUSH BUGLE CABIN CAMEL CANDY CANOE CARGO CEDAR CHAIN CHALK CHARM CHIME CIDER CLIFF CLOCK CLOUD
CLOVE CLOWN COACH COBRA COCOA COMET CORAL CRANE CURRY DAISY DANCE DINER DINGO DREAM DRESS DRIFT EAGLE EARTH
EASEL EBONY ELBOW EMBER FENCE FIELD FINCH FLAME FLASK FLINT FLUTE FROST FRUIT FUDGE GECKO GHOST GIANT GLOBE
GOOSE GRAPE GRASS GRAVY GREEN GUAVA GUIDE HAZEL HEART HEDGE HERON HINGE HIPPO HONEY HOTEL HOUSE HYENA IGLOO
INLET IVORY JELLY JEWEL JUICE KAYAK KIOSK KOALA LADLE LARCH LEMON LILAC LINEN LOTUS LUNCH MANGO MAPLE MARSH
MELON MUSIC NORTH NURSE OASIS OCEAN OLIVE ONION OPERA ORBIT ORGAN OTTER PANDA PAPER PASTA PATIO PEACH PEARL
PECAN PENNY PIANO PILOT PIZZA PLANT PLAZA POPPY PORCH PRISM QUAIL QUEEN QUILT RADIO RANCH RAVEN RIVER ROBIN
ROBOT RUGBY SALAD SALSA SATIN SAUNA SCARF SHARK SHEEP SHELL SHIRT SLATE SLEET SMILE SMOKE SNAIL SNAKE SOLAR
SOUTH SPICE SPOON SQUID STAMP STONE STORK STRAW SUGAR SUNNY SWORD SYRUP THORN THUMB TIGER TOAST TOPAZ
TOWEL TRAIN TRUCK TULIP TUNIC UNCLE VAULT VIOLA WAGON WALTZ WATCH WATER WHEAT WHEEL WORLD YACHT ZEBRA
'''.split()
WORD_SECONDS = 30 * 60         # after the host last asked for it; the page asks every minute
GUESSES = ((10, 10 * 60),)     # words that lead nowhere, from one connection
NEW_WORDS = ((30, 60 * 60),)   # given to one connection
words = {}                  # word -> {'room', 'game', 'until'}

rooms = {}                  # code -> {'peers': {id: Peer}, 'host': id, 'rate': {id: [window_start, sent]}, 'joins': [window_start, n], 'reconnects': {id: [window_start, n]}, 'accounts': {id: account}, 'met': {id: those it was here with}}
lock = threading.Lock()     # may be taken while the accounts are locked, so never ask them anything while holding it
who_lock = threading.Lock()  # one table at a time is told who is there. Never taken while holding another
stats = None                # where visits are counted, if they are
tries = tablesense_accounts.Limits(time.monotonic)  # only touched while holding lock
desk = None                 # where people sign in, if they can
home = None                 # the connection whose visits are not counted: our own
started = time.time()


class Line(queue.Queue):
    """What waits to be sent to one browser, and how long it is altogether."""
    def _init(self, maxsize):
        super()._init(maxsize)
        self.length = 0

    def _put(self, text):
        super()._put(text)
        self.length += len(text or '')

    def _get(self):
        text = super()._get()
        self.length -= len(text or '')
        return text


class Peer:
    def __init__(self, sock, house):
        self.q = Line(maxsize=MAX_QUEUE)
        self.sock = sock
        self.house = house   # the connection it comes from
        self.name = secrets.token_hex(8)  # tells this connection from the browser's next one
        self.leaving = False
        self.heard = time.monotonic()  # when it last answered

    def end(self):
        """Finish the stream at once, instead of at its next ping."""
        try:
            self.q.put_nowait(None)
        except queue.Full:
            self.drop()

    def drop(self):
        """Close the connection; its stream thread then cleans up after itself."""
        try:
            self.sock.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass


def roster(room):
    return json.dumps({'peers': list(room['peers']), 'host': room['host']})


def within(rate, n, limit):
    """Count n more against a [window_start, used] pair; False if over the limit."""
    now = time.monotonic()
    if now - rate[0] > RATE_SECONDS:
        rate[0], rate[1] = now, 0
    if rate[1] + n > limit:
        return False
    rate[1] += n
    return True


def allow(room, me, n):
    """True if this browser may send n more messages now. Each browser has its own
    allowance, so one cannot use up another's, and together they stay well under
    MAX_QUEUE, so a browser that is reading cannot be flooded off the table."""
    limit = HOST_MSGS if me == room['host'] else GUEST_MSGS
    return within(room['rate'].setdefault(me, [0.0, 0]), n, limit)


def push(peer, text):
    if peer.q.length + len(text) > MAX_WAITING:
        return peer.drop()  # as below
    try:
        peer.q.put_nowait(text)
    except queue.Full:
        # Senders are rate-limited, so only a browser that has stopped reading gets
        # here. Close it: it reconnects by itself and asks the host for the table again.
        peer.drop()


def crowded(room, house, area):
    """Why this connection may not sit down here, or None. Call with the lock held."""
    if room is None:
        if sum(r['house'] == house for r in rooms.values()) >= HOUSE_ROOMS or sum(r['area'] == area for r in rooms.values()) >= AREA_ROOMS:
            return 'many'
        if len(rooms) >= MAX_ROOMS:
            return 'busy'
    elif len(room['peers']) >= MAX_PEERS:
        return 'full'
    if sum(p.house == house for r in rooms.values() for p in r['peers'].values()) >= HOUSE_PEERS:
        return 'many'
    return None


class Tables(tablesense_accounts.NoTables):
    def at(self, room, person):
        with lock:
            r = rooms.get(room)
            return bool(r) and any(r['accounts'].get(p) == person for p in r['peers'])

    def who(self, room, peer, person):
        with lock:
            r = rooms.get(room)
            together = r and any(r['accounts'].get(p) == person for p in r['met'].get(peer, ()))
            return r['accounts'].get(peer) if together else None


def give_word(code, game, who):
    """The word that leads to this table. Call with the lock held."""
    now = time.monotonic()
    for w in [w for w, t in words.items() if t['until'] <= now]:
        del words[w]
    word = next((w for w, t in words.items() if t['room'] == code), None)
    if word is None:
        if len(words) == len(WORDS):  # all of them taken: tables that closed can do without
            for w in [w for w, t in words.items() if t['room'] not in rooms]:
                del words[w]
        free = [w for w in WORDS if w not in words]
        if not free or not tries.ok(f'new {who}', NEW_WORDS):
            return None
        word = secrets.choice(free)
    words[word] = {'room': code, 'game': game, 'until': now + WORD_SECONDS}
    return word


def follow_word(word, who):
    """(status, answer) for somebody who typed a word. Call with the lock held."""
    t = words.get(word.upper())
    if tries.over(f'guess {who}', GUESSES):
        return 429, {'error': 'slow'}
    if t and t['until'] > time.monotonic():
        return 200, {'room': t['room'], 'game': t['game']}
    tries.ok(f'guess {who}', GUESSES)
    return 404, {'error': 'nothing'}


def introduce(code):
    """Tell everyone at a table which of the others are signed in, and as whom."""
    if not desk:
        return
    with who_lock:
        with lock:
            room = rooms.get(code)
            ids = {**dict.fromkeys(room['peers']), **room['accounts']} if room and room['accounts'] else None
            met = {p: set(m) for p, m in room['met'].items()} if ids else None
        if not ids:
            return
        try:
            told = desk.accounts.faces(ids, met)
        except sqlite3.Error:
            return  # they play on as they would without accounts
        with lock:
            for pid, peer in list(rooms.get(code, {}).get('peers', {}).items()):
                if pid in told:
                    push(peer, json.dumps({'who': told[pid]}))


prints = {}  # file -> (size, time changed, fingerprint)


def fingerprint(path):
    try:
        s = os.stat(path)
        had = prints.get(path)
        if not had or had[:2] != (s.st_size, s.st_mtime):
            with open(path, 'rb') as f:
                had = prints[path] = (s.st_size, s.st_mtime, hashlib.sha256(f.read()).hexdigest()[:10])
        return had[2]
    except OSError:
        return None


class Handler(http.server.SimpleHTTPRequestHandler):
    server_version = 'TableSense'
    timeout = IO_TIMEOUT
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.woff2': 'font/woff2'}

    def log_message(self, fmt, *args):
        pass  # keep the journal quiet

    def end_headers(self):
        # browsers and Cloudflare must check for a newer copy on every visit, except of a file
        # whose address has its fingerprint in it: that one can never change
        self.send_header('Cache-Control', 'no-store' if self.private else 'public, max-age=31536000, immutable' if self.keeps else 'no-cache')
        # Go's engine runs on several threads, which browsers only allow on a page kept apart from other
        # sites. Every page is, not only Go's: Safari cannot open a panel out into a table (js/lake.js)
        # between a page that is kept apart and one that is not
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "frame-ancestors 'self'")  # no other site may show ours inside its own page
        super().end_headers()

    keeps = private = False
    table = None         # the table that a request about friends came from

    def send_head(self):
        # The engines are big. Their addresses have a fingerprint (?h=), as the fonts' do, and next to each .wasm is a
        # smaller copy, NAME.wasm.FINGERPRINT.br, which nearly every browser can unpack
        url = urlparse(self.path)
        try:
            if b'\0' in os.fsencode(self.translate_path(url.path)):
                raise ValueError
        except ValueError:  # no file can have such a name
            self.send_error(404)
            return None
        want = parse_qs(url.query).get('h', [''])[0]
        # while a new version is being copied here it may be the wrong file: then nobody may keep it
        self.keeps = bool(want) and ('/engine/' in url.path or url.path.startswith('/fonts/')) and fingerprint(self.translate_path(url.path)) == want
        if not self.keeps or not url.path.endswith('.wasm') or not re.search(r'\bbr\b', self.headers.get('Accept-Encoding', '')):
            return super().send_head()
        try:
            f = open(self.translate_path(url.path) + f'.{want}.br', 'rb')
        except OSError:
            return super().send_head()
        self.send_response(200)
        self.send_header('Content-Type', 'application/wasm')
        self.send_header('Content-Encoding', 'br')
        self.send_header('Vary', 'Accept-Encoding')
        self.send_header('Content-Length', str(os.fstat(f.fileno()).st_size))
        self.end_headers()
        return f

    def send_error(self, code, message=None, explain=None):
        # a wrong address gets a page that leads back to the games
        if code != 404 or self.command not in ('GET', 'HEAD'):
            return super().send_error(code, message, explain)
        try:
            with open(os.path.join(self.directory, '404.html'), 'rb') as f:
                body = f.read()
        except OSError:
            return super().send_error(code, message, explain)
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command == 'GET':
            self.wfile.write(body)

    def list_directory(self, path):
        self.send_error(404)  # nobody needs a list of our files

    def reply(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def route(self):
        url = urlparse(self.path)
        m = ROOM_RE.match(url.path)
        if not m:
            return None
        key = parse_qs(url.query).get('key', [''])[0]
        if not KEY_RE.match(key):
            self.reply(400, {'error': 'bad key'})
            return False
        me = hashlib.sha256(key.encode()).hexdigest()[:16]  # public id
        return m.group(1), m.group(2), me

    def account(self):
        self.private = True
        part, what = re.match(r'/api/(me|owner)/(.*)', urlparse(self.path).path).groups()
        if part == 'owner':
            key = self.has_key()
            status, answer, cookies, headers = desk.answer(self, what, lambda: desk.manage(self, what, key)) if desk and self.command == 'POST' else (404, {'error': 'not found'}, [], {})
        else:
            status, answer, cookies, headers = desk.answer(self, what) if desk else (503, {'error': 'off'}, [], {})
            if status == 200 and what in ('ask', 'answer') and self.table:
                introduce(self.table)  # both see at once what has become of it
        body = json.dumps(answer, ensure_ascii=False, indent=2 if headers else None).encode('utf-8', 'replace')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        for c in cookies:
            self.send_header('Set-Cookie', c)
        for k, v in headers.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.startswith(('/api/me/', '/api/owner/')):
            return self.account()
        if urlparse(self.path).path == '/api/stats':
            return self.numbers()
        word = WORD_RE.match(urlparse(self.path).path)
        if word:
            self.private = True
            with lock:
                status, answer = follow_word(word.group(1), self.house())
            return self.reply(status, answer)
        r = self.route()
        if r is None:
            if self.path.startswith('/api/'):
                return self.reply(404, {'error': 'not found'})
            return super().do_GET()
        if r is False:
            return
        code, what, me = r
        if what != 'events':
            return self.reply(405, {'error': 'use POST'})
        self.stream(code, me)

    def house(self):
        return tablesense_accounts.connection(tablesense_accounts.Desk.ip(self))

    def word(self, code, me):
        self.private = True
        try:
            m = json.loads(self.rfile.read(min(200, max(0, int(self.headers.get('Content-Length', '0'))))))
            game, over = m.get('game'), m.get('over') is True
        except (ValueError, AttributeError):
            return self.reply(400, {'error': 'bad message'})
        if not over and (not isinstance(game, str) or game not in tablesense_accounts.GAMES):
            return self.reply(400, {'error': 'bad message'})
        with lock:
            room = rooms.get(code)
            if not room or me not in room['peers'] or room['host'] != me:
                word = False
            elif over:
                for w in [w for w, t in words.items() if t['room'] == code]:
                    del words[w]
                word = None
            else:
                word = give_word(code, game, self.house())
        if word is False:
            return self.reply(409, {'error': 'not your table'})
        self.reply(200, {'word': word})

    def has_key(self):
        return bool(stats and stats.opens(self.headers.get('Authorization', '').removeprefix('Bearer ')))

    def ours(self):
        """Whether this comes from the Pi's own home: the owner, or a test."""
        ip = tablesense_accounts.Desk.ip(self)
        try:
            a = ipaddress.ip_address(ip)
            return (a.is_private and not a.is_loopback) or bool(home and home.has(tablesense_accounts.connection(ip)))
        except ValueError:
            return False

    def uncounted(self):
        """Somebody who is not a visitor: at the Pi's home, or the owner signed in anywhere."""
        try:
            return self.ours() or bool(desk and desk.owner(self))
        except sqlite3.Error:
            return False

    def numbers(self):
        self.private = True
        key = self.has_key()
        try:
            owner = bool(desk and desk.owner(self))
        except sqlite3.Error:
            owner = False
        if not stats or not (key or owner):
            return self.reply(404, {'error': 'not found'})
        with lock:
            tables = {'open': len(rooms), 'people': sum(len(r['peers']) for r in rooms.values()), 'most': MAX_ROOMS}
        try:
            accounts = desk.accounts.report() if desk else None
        except sqlite3.Error:
            accounts = None
        self.reply(200, {**stats.report(), 'accounts': accounts, 'key': key, 'owner': owner, 'tables': tables, 'machine': tablesense_stats.machine(), 'started': int(started)})

    def note(self):
        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            length = -1
        if length < 0 or length > MAX_NOTE:
            return self.reply(413, {'error': 'too large'})
        body = self.rfile.read(length)
        # only our own pages; and always the same answer, whatever became of the note
        if stats and self.headers.get('Sec-Fetch-Site', 'same-origin') == 'same-origin':
            try:
                m = tablesense_stats.read(body)
                # what breaks is worth knowing wherever it happens
                if isinstance(m, dict) and (m.get('what') == 'problem' or not self.uncounted()):
                    stats.note(m, self.headers.get('User-Agent', ''))
                elif isinstance(m, dict) and m.get('what') in ('begin', 'end') and isinstance(m.get('room'), str):
                    with lock:
                        visited = rooms.get(m['room'], {}).get('visited')
                    if visited:  # our own table, but a visitor plays at it: the game counts, and we do not
                        stats.note({**m, 'who': None})
            except (sqlite3.Error, UnicodeError):
                pass  # a full disk, perhaps, or half a letter: the games matter more
        self.send_response(204)
        self.end_headers()

    def do_POST(self):
        if self.path.startswith(('/api/me/', '/api/owner/')):
            return self.account()
        if self.path == '/api/note':
            return self.note()
        r = self.route()
        if not r:
            if r is None:
                self.reply(404, {'error': 'not found'})
            return
        code, what, me = r
        if what == 'leave':
            name = parse_qs(urlparse(self.path).query).get('stream', [''])[0]
            with lock:
                peer = rooms.get(code, {}).get('peers', {}).get(me)
                if peer and peer.name == name and not peer.leaving:
                    peer.leaving = True
                    timer = threading.Timer(LEAVE_SECONDS, peer.end)
                    timer.daemon = True
                    timer.start()
            return self.reply(200, {'ok': True})
        if what == 'here':
            name = parse_qs(urlparse(self.path).query).get('stream', [''])[0]
            with lock:
                peer = rooms.get(code, {}).get('peers', {}).get(me)
                known = bool(peer and peer.name == name)
                if known:
                    peer.heard = time.monotonic()
            return self.reply(200, {'ok': known})
        if what == 'word':
            return self.word(code, me)
        if what != 'send':
            return self.reply(405, {'error': 'use GET'})
        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            length = -1
        if length < 0 or length > MAX_BODY:
            return self.reply(413, {'error': 'too large'})
        try:
            msgs = json.loads(self.rfile.read(length))['msgs']
            assert isinstance(msgs, list) and len(msgs) <= MAX_MSGS
        except Exception:
            return self.reply(400, {'error': 'bad message'})
        with lock:
            room = rooms.get(code)
            if not room or me not in room['peers']:
                return self.reply(409, {'error': 'not at this table'})
            if not allow(room, me, len(msgs)):
                return self.reply(429, {'error': 'slow down'})
            for msg in msgs:
                if not isinstance(msg, dict):
                    continue
                text = json.dumps({'from': me, 'data': msg.get('data')})
                to = msg.get('to')
                for pid, peer in list(room['peers'].items()):
                    if pid != me and (to is None or to == pid):
                        push(peer, text)
        self.reply(200, {'ok': True})

    def refuse(self, why):
        """No place. A page cannot see the status of a stream that was refused, so it is told in one."""
        if 'text/event-stream' not in self.headers.get('Accept', ''):
            return self.reply({'busy': 503, 'many': 429, 'full': 403}[why], {'error': why})
        body = b'data: ' + json.dumps({'no': why}).encode() + b'\n\n'
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def stream(self, code, me):
        house, area = self.house(), tablesense_accounts.area(tablesense_accounts.Desk.ip(self))
        mine, visitor = Peer(self.connection, house), not self.uncounted()
        q = mine.q
        q.put_nowait(json.dumps({'you': me, 'stream': mine.name}))  # tell the browser its public id
        person = None
        if desk:
            try:
                person = desk.person(self) if desk.ours(self) else None
            except sqlite3.Error:
                pass
        host = parse_qs(urlparse(self.path).query).get('host', [''])[0]  # a guest back before the host
        with lock:
            room = rooms.get(code)
            old = room and room['peers'].get(me)
            no = None if old else crowded(room, house, area)
            if no:
                return self.refuse(no)
            if room is None:
                room = rooms[code] = {'peers': {}, 'house': house, 'area': area, 'host': host if ID_RE.match(host) else me, 'rate': {}, 'joins': [0.0, 0], 'reconnects': {}, 'accounts': {}, 'met': {}}
            # Newcomers are limited per table. The host and anyone coming back skip
            # that queue but may only reconnect so often.
            known = old is not None or me == room['host']
            if known:
                ok = within(room['reconnects'].setdefault(me, [0.0, 0]), 1, RECONNECT_LIMIT)
            else:
                ok = within(room['joins'], 1, JOIN_LIMIT)
            if not ok:
                return self.reply(429, {'error': 'slow down'})
            # forget the counters of browsers that left a while ago
            now = time.monotonic()
            for counters in (room['rate'], room['reconnects']):
                for pid in [p for p, r in counters.items()
                            if p not in room['peers'] and now - r[0] > RATE_SECONDS]:
                    del counters[pid]
            if old is not None:
                old.drop()  # same browser reconnected: close its earlier stream
            room['peers'][me] = mine
            if person:
                room['accounts'].pop(me, None)
                room['accounts'][me] = person
                for gone in [p for p in room['accounts'] if p not in room['peers']][:-MAX_PEERS]:
                    del room['accounts'][gone]  # left long ago
            else:
                room['accounts'].pop(me, None)
            known = {*room['peers'], *room['accounts']}
            room['met'] = {p: m & known for p, m in room['met'].items() if p in known}
            for pid in room['peers']:
                if pid != me:
                    room['met'].setdefault(me, set()).add(pid)
                    room['met'].setdefault(pid, set()).add(me)
            text = roster(room)
            # a reconnect changes nothing for the others, so only the newcomer is told
            for other in ([mine] if old is not None else list(room['peers'].values())):
                push(other, text)
            if visitor:
                room['visited'] = True
            open_now = sum('visited' in r for r in rooms.values())
        introduce(code)
        try:
            if stats and visitor:
                stats.tables(open_now)
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.send_header('X-Accel-Buffering', 'no')
            self.end_headers()
            ping = time.monotonic() + PING_SECONDS
            while True:
                try:
                    msg = q.get(timeout=max(0, ping - time.monotonic()))
                except queue.Empty:
                    if time.monotonic() - mine.heard > SILENT_SECONDS:
                        break
                    self.wfile.write(b'data: {"ping": 1}\n\n')
                    self.wfile.flush()
                    ping = time.monotonic() + PING_SECONDS
                    continue
                if msg is None:
                    break
                self.wfile.write(b'data: ' + msg.encode() + b'\n\n')
                self.wfile.flush()
        except OSError:
            pass  # the browser went away
        finally:
            with lock:
                room = rooms.get(code)
                if room and room['peers'].get(me) is mine:
                    del room['peers'][me]
                    if not room['peers']:
                        del rooms[code]
                    else:
                        # the host keeps the table even through a dropped connection
                        text = roster(room)
                        for other in list(room['peers'].values()):
                            push(other, text)


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    # a page asks for a dozen files at once; the usual queue of 5 turns some away
    request_queue_size = 128

    def handle_error(self, request, client_address):
        # browsers go away all the time. In the journal that would hide what is really wrong
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):
            super().handle_error(request, client_address)


def stopping(*_):
    raise KeyboardInterrupt


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--host', default='127.0.0.1')  # this computer only, unless told otherwise
    ap.add_argument('--port', type=int, default=8765)
    ap.add_argument('--dir', default=os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--stats', default=os.path.expanduser('~/.tablesense'))  # counts visits if this folder exists
    ap.add_argument('--accounts', default=os.path.expanduser('~/.tablesense'))  # accounts, if this folder has resend.key
    ap.add_argument('--show-codes', action='store_true')  # for trying accounts out: print codes here instead of emailing them
    args = ap.parse_args()
    global stats, desk, home
    if args.show_codes and args.host != '127.0.0.1':
        ap.error('--show-codes is only for this computer')
    desk = tablesense_accounts.open_desk(args.accounts, args.show_codes)
    if desk:
        desk.accounts.tables = Tables()
    stats = tablesense_stats.open_stats(args.stats)
    if stats and args.host == '0.0.0.0':  # the real site, not a copy on somebody's computer
        home = tablesense_stats.Home(tablesense_accounts.connection).watch()
    signal.signal(signal.SIGTERM, stopping)  # a restart saves the counts first
    httpd = Server(
        (args.host, args.port), functools.partial(Handler, directory=args.dir))
    print(f'Serving Table Sense at http://{args.host}:{args.port}', flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print('\nStopped.')
    finally:
        if stats:
            stats.close()
        if desk:
            desk.accounts.close()


if __name__ == '__main__':
    main()
