# Counting visits and games.  Run:  python3 test/stats.test.py
import json, os, signal, stat, subprocess, sys, tempfile, time, urllib.error, urllib.request
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, ROOT)
sys.dont_write_bytecode = True
import tablesense_stats as T
bad = 0
def ok(c, m):
    global bad
    bad += not c
    print('ok:' if c else 'FAIL:', m)
A, B, C = ('%032x' % n for n in (1, 2, 3))
now = [time.mktime((2026, 12, 20, 12, 0, 0, 0, 0, -1))]
with tempfile.TemporaryDirectory() as d:
    s = T.Stats(d, lambda: now[0])
    n = lambda what, who=A, game='chess', how='solo', page='play': s.note({'what': what, 'who': who, 'game': game, 'how': how, 'page': page})
    n('open'); n('open'); n('begin'); n('here'); n('open', B, '', page='home'); n('open', B, 'go', page='learn')
    n('begin', B, 'go', 'friend'); n('end', B, 'go', 'friend'); n('open', None, 'go')
    r = s.report()
    ok(r['today'] == {'people': 2, 'new': 2, 'games': 2}, 'two browsers and two games today')
    ok(r['games']['chess'] == {'play': 2, 'solo': 1}, 'chess opened twice and begun once')
    ok(r['games']['go'] == {'learn': 1, 'friend': 1, 'end': 1, 'play': 1}, 'a game with a friend, begun and ended')
    ok(r['now']['people'] == 2 and r['now']['playing'] == {'chess': {'solo': 1, 'friend': 0}, 'go': {'solo': 0, 'friend': 1}}, 'who is there now')
    for m in (None, [], 7, {}, {'what': 'open'}, {'what': 'x', 'page': 'play', 'game': 'go'}, {'what': 'begin', 'page': 'home'}, {'what': 'open', 'page': 'play', 'game': 'poker'}, {'what': ['open'], 'page': {}, 'game': []}):
        try: ok(s.note(m) is False, f'ignored: {m}')
        except Exception as e: ok(False, f'{m} broke it: {e!r}')
    ok(s.note({'what': 'open', 'page': 'home', 'who': "'; DROP TABLE seen; --"}) and s.report()['everyone'] == 2, 'a made-up name is not a browser')
    now[0] += 86400
    n('open'); n('open', C)
    r = s.report()
    ok(r['now']['people'] == 2 and r['today'] == {'people': 2, 'new': 1, 'games': 0} and r['week'] == 3 and r['everyone'] == 3, 'the next day: one back, one new')
    ok(len(r['days']) == 30 and [x['people'] for x in r['days'][-2:]] == [2, 2] and r['since'] == '2026-12-20', 'day by day')
    ok(r['peaks']['people']['n'] == 2, 'the busiest moment')
    s.second = [int(now[0]), T.MAX_NOTES]
    ok(n('open') is False, 'a flood is turned away')
    ok(stat.S_IMODE(os.stat(os.path.join(d, 'key')).st_mode) == 0o600 and s.opens(s.key) and not s.opens('') and not s.opens(s.key[:-1]) and not s.opens('é'), 'only the key opens it')
    key = s.key
    s.close()
    ok(A.encode() not in open(os.path.join(d, 'stats.db'), 'rb').read(), 'the number a browser made up is not kept as it is')
    s = T.Stats(d, lambda: now[0]); ok(s.key == key and s.report()['everyone'] == 3, 'kept through a restart'); s.close()
with tempfile.TemporaryDirectory() as d:
    s = T.Stats(d, lambda: now[0])
    phone = 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36'
    seen = lambda agent: s.note({'what': 'open', 'page': 'history', 'game': 'chess', 'who': A}, agent)
    broke = lambda agent: s.note({'what': 'problem', 'text': 'story is not defined', 'at': 'js/history.js:6', 'page': 'history', 'game': 'chess'}, agent)
    robots = (phone + ' (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)', 'Mozilla/5.0 (compatible; YandexBot/3.0)', phone + ' (compatible; Google-InspectionTool/1.0)', 'facebookexternalhit/1.1', phone.replace('Chrome', 'HeadlessChrome'))
    ok(not any(seen(a) or broke(a) for a in robots) and s.report()['everyone'] == 0 and not s.report()['problems'], 'robots are not visitors, and what breaks for them is not listed')
    ok(seen(phone) and broke(phone) and seen(phone.replace('Nexus 5X', 'CUBOT X30')) and s.report()['everyone'] == 1, 'people with telephones are, whatever make')
    s.close()
with tempfile.TemporaryDirectory() as d:
    s = T.Stats(d, lambda: now[0])
    IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1'
    p = lambda **k: s.note({'what': 'problem', 'text': 'x is not a function', 'at': 'js/ui.js:12', 'game': 'chess', 'page': 'play', 'version': '8d9a400', **k}, IPHONE)
    ok(p() and p() and p(page='learn', game='go') and p(text='<b>\n\x00bad'), 'errors are taken')
    r = s.report()
    ok(r['broke'] == 4 and r['problems'][-1]['n'] + r['problems'][0]['n'] == 4 and {x['text'] for x in r['problems']} == {'x is not a function', '<b> bad'} and r['problems'][0]['browsers'] == 'Safari 17 on iPhone', 'and put together')
    ok(not any(p(**k) for k in ({'text': ''}, {'text': None}, {'text': ['a']}, {'page': 'nose'})) and p(text='y', at='https://evil.example/?token=1', version='<x>') and [x['at'] + x['versions'] for x in s.report()['problems'] if x['text'] == 'y'] == [''], 'nothing odd gets in')
    for i in range(300): now[0] += 1; p(text=f'made up {i}')
    ok(s.db.execute('SELECT COUNT(*) FROM problems').fetchone()[0] == T.MAX_PROBLEMS, 'a flood of errors stops')
    l = lambda what, lesson='1 Three suits', game='mahjong': s.note({'what': what, 'lesson': lesson, 'game': game})
    ok(l('lesson') and l('lesson') and l('lesson-done') and l('lesson', '10 Later') and l('lesson', '2 Hands') and not any((l('lesson', '0 x'), l('lesson', 'x'), l('lesson', None), l('lesson', '1 <b>'), l('lesson', '1 x', 'poker'))), 'lessons')
    ok(s.report()['lessons'] == {'mahjong': [{'at': 1, 'title': 'Three suits', 'begun': 2, 'done': 1}, {'at': 2, 'title': 'Hands', 'begun': 1, 'done': 0}, {'at': 10, 'title': 'Later', 'begun': 1, 'done': 0}]}, 'in their order')
    ok(s.report()['backup'] == {'at': None, 'late': False}, 'no backup yet')
    open(os.path.join(d, 'backed-up'), 'w').close(); os.utime(os.path.join(d, 'backed-up'), (now[0] - 4 * 86400,) * 2)
    ok(s.report()['backup']['late'], 'a late backup')
    who = lambda i: s.note({'what': 'open', 'page': 'home', 'who': f'{i:032x}'})
    for i in (1, 2, 3): who(i)
    now[0] += 7 * 86400; who(1)
    ok(sum(w['new'] for w in s.report()['returns']) == 0, 'a week is not judged early')
    now[0] += 86400; who(2)
    w = s.report()['returns'][-1]; ok((w['new'], w['back']) == (3, 1), 'one of three came back within seven days')
    s.close()
# Which link people came by
with tempfile.TemporaryDirectory() as d:
    now = [time.mktime((2026, 12, 20, 12, 0, 0, 0, 0, -1))]
    s = T.Stats(d, lambda: now[0])
    n = lambda who, what='open', source=None, how='solo': s.note({'what': what, 'who': '%032x' % who, 'game': 'cribbage', 'how': how, 'page': 'play', 'from': source})
    n(1, source='reddit'); n(2, source='reddit'); n(3, source='invite'); n(4); n(5, source='<b>x'); n(6, source=['reddit'])
    n(1, 'begin'); n(1, 'begin'); n(1, 'end'); n(2, 'begin'); n(4, 'begin'); n(4, source='reddit'); n(1, source='invite')
    n(3, 'invite', 'invite', 'friend'); n(3, 'invite-begin', 'invite', 'friend')
    get = lambda: {x.pop('from'): x for x in s.report()['sources']}
    ok(get() == {'reddit': {'new': 2, 'began': 2, 'ended': 1, 'back': 0, 'ripe': 0, 'second': 0}, 'invite': {'new': 1, 'began': 0, 'ended': 0, 'back': 0, 'ripe': 0, 'second': 0}}, 'only new people count, once, by the link they first came by')
    ok(s.report()['games']['cribbage']['invite'] == 1 and s.report()['games']['cribbage']['invite-begin'] == 1 and s.report()['today']['games'] == 4, 'invitations opened, and games begun from one')
    n(3, 'join', 'invite', 'friend'); n(3, 'stay', 'invite', 'friend')
    ok((get()['invite']['began'], get()['invite']['ended']) == (1, 1) and s.report()['today']['games'] == 4, 'a guest is known to have played, and the game is not counted twice')
    now[0] += 3 * 86400; n(1)
    now[0] += 5 * 86400; n(2)
    ok(get()['reddit'] == {'new': 2, 'began': 2, 'ended': 1, 'back': 2, 'ripe': 0, 'second': 0}, 'back on another day, and the second week not judged early')
    now[0] += 6 * 86400
    ok((get()['reddit']['ripe'], get()['reddit']['second']) == (2, 1), 'one of two came back in the second week')
    s.second = [0, 0]
    for i in range(T.MAX_SOURCES + 5): now[0] += 1; n(100 + i, source=f'made-up-{i}')
    ok(len(get()) == T.MAX_SOURCES + 1 and get()['other']['new'] == 7, 'a flood of made-up links stops')
    s.close()
UA = {'Chrome 120 on Android': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36', 'Edge 121 on Windows': 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36 Edg/121.0', 'Firefox 130 on Mac': 'Mozilla/5.0 (Macintosh; rv:130.0) Gecko/20100101 Firefox/130.0', 'Chrome 119 on iPhone': 'Mozilla/5.0 (iPhone; CPU) AppleWebKit/605.1.15 CriOS/119.0 Mobile Safari/604.1', 'A browser on something else': ''}
ok(all(T.browser(v) == k for k, v in UA.items()), 'browsers by name')
t0 = time.time(); [T.browser(a) for a in ('Version/1 ' * 6500, 'Version/' + '1' * 65000, 'Chrome/' * 9000, 'Safari Version/1 ' * 4000)]; ok(time.time() - t0 < .05, 'an enormous browser name takes no time')
h = T.Home(lambda ip: ip[:7]); h.ask = lambda family: '203.0.113.9' if family == 2 else (_ for _ in ()).throw(OSError())
h.look(); ok(h.has('203.0.1') and not h.has('8.8.8.8'), 'our own connection')
ok(T.open_stats('/nowhere/at/all') is None, 'no folder, no counting')
ok(0 < T.machine()['disk'] < 1, 'the disk')

with tempfile.TemporaryDirectory() as d:
    import socket
    k = socket.socket(); k.bind(('127.0.0.1', 0)); port = k.getsockname()[1]; k.close()
    p = subprocess.Popen([sys.executable, '-B', os.path.join(ROOT, 'server.py'), '--port', str(port), '--stats', d], stdout=subprocess.DEVNULL,
        preexec_fn=lambda: signal.signal(signal.SIGINT, signal.SIG_IGN))  # as when it is started in the background
    def ask(path, data=None, **h):
        for _ in range(50):
            try:
                with urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{port}{path}', data, {k.replace('_', '-'): v for k, v in h.items()}), timeout=5) as r: return r.status, r.read()
            except urllib.error.HTTPError as e: return e.code, e.read()
            except urllib.error.URLError: time.sleep(.1)
    note = json.dumps({'what': 'begin', 'who': A, 'game': 'durak', 'how': 'solo', 'page': 'play'}).encode()
    ok(ask('/api/note', note)[0] == 204, 'a note is taken')
    ask('/api/note', note, Sec_Fetch_Site='cross-site')
    ok(ask('/api/note', b'x' * 701)[0] == 413 and ask('/api/note', b'\xff{')[0] == 204, 'long and broken notes')
    ok(ask('/api/stats')[0] == 404 and ask('/api/stats', Authorization='Bearer wrong')[0] == 404, 'closed without the key')
    key = open(os.path.join(d, 'key')).read()
    code, body = ask('/api/stats', Authorization=f'Bearer {key}')
    r = json.loads(body)
    ok(code == 200 and r['games']['durak'] == {'solo': 1} and r['tables']['open'] == 0, 'the numbers, without the other site')
    full = lambda **k: json.dumps({'what': 'begin', 'who': C, 'game': 'mahjong', 'how': 'friend', 'page': 'play', 'full': True, **k}).encode()
    home, mahjong = {'CF_Connecting_IP': '192.168.1.5'}, lambda: json.loads(ask('/api/stats', Authorization=f'Bearer {key}')[1])
    ask('/api/note', full(how='solo'), **home); ask('/api/note', full(room='ABCDE'), **home); ask('/api/note', full(room=['x']), **home)
    ok(mahjong()['games']['mahjong'] == {}, 'nothing from our own home')
    sit = lambda who, **h: urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{port}/api/rooms/ABCDE/events?key={who * 28}', headers={k.replace('_', '-'): v for k, v in h.items()}), timeout=5)
    host = sit('a', **home); host.readline(); ask('/api/note', full(room='ABCDE'), **home)
    ok(mahjong()['games']['mahjong'] == {} and 'tables' not in mahjong()['peaks'], 'nor when we sit at a table alone')
    guest = sit('b', CF_Connecting_IP='8.8.8.8'); guest.readline(); ask('/api/note', full(room='ABCDE'), **home); ask('/api/note', full(room='ABCDE', what='end'), **home)
    r = mahjong()
    ok(r['games']['mahjong'] == {'friend': 1, 'full-begin': 1, 'end': 1, 'full-end': 1} and r['everyone'] == 1 and r['peaks']['tables']['n'] == 1, 'but a game with a visitor counts, and we are still no visitor')
    note = lambda **k: ask('/api/note', json.dumps({'what': 'begin', 'who': C, 'game': 'go', 'how': 'solo', 'page': 'play', **k}).encode(), CF_Connecting_IP='7.7.7.7')
    was = mahjong()['games'].get('go', {}); note(kind='capture'); note(kind='other'); note(kind=['x']); note(game='chess', kind='capture')
    now = mahjong()['games']; ok(now['go'].get('capture-begin', 0) == was.get('capture-begin', 0) + 1 and now['go']['solo'] == was.get('solo', 0) + 3 and 'capture-begin' not in now['chess'], 'the capture game of Go is counted among the games of Go')
    host.close(); guest.close()
    ok(ask('/api/note', b'{"what": "lesson", "game": "go", "page": "learn", "lesson": "1 a\\ud800"}', CF_Connecting_IP='7.7.7.7')[0] == 204, 'half a letter does no harm')
    p.send_signal(signal.SIGTERM); p.wait(10)
    s = T.Stats(d); ok(s.report()['games']['durak'] == {'solo': 1}, 'saved when the server is stopped'); s.close()
# what comes last is saved too, even if nothing follows
with tempfile.TemporaryDirectory() as d:
    was, T.SAVE_SECONDS = T.SAVE_SECONDS, .3
    s = T.Stats(d); s.note({'what': 'begin', 'who': 'a' * 32, 'game': 'go', 'how': 'solo', 'page': 'play'})
    time.sleep(1)
    import sqlite3
    ok(sqlite3.connect(os.path.join(d, 'stats.db')).execute("SELECT SUM(n) FROM counts WHERE what = 'begin'").fetchone()[0] == 1, 'the last note is saved without another one'); s.close()
    T.SAVE_SECONDS = was
print('\nALL TESTS PASSED' if not bad else f'\n{bad} FAILED')
sys.exit(bool(bad))
