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
    ok(ask('/api/note', b'x' * 500)[0] == 413 and ask('/api/note', b'\xff{')[0] == 204, 'long and broken notes')
    ok(ask('/api/stats')[0] == 404 and ask('/api/stats', Authorization='Bearer wrong')[0] == 404, 'closed without the key')
    key = open(os.path.join(d, 'key')).read()
    code, body = ask('/api/stats', Authorization=f'Bearer {key}')
    r = json.loads(body)
    ok(code == 200 and r['games']['durak'] == {'solo': 1} and r['tables']['open'] == 0, 'the numbers, without the other site')
    p.send_signal(signal.SIGTERM); p.wait(10)
    s = T.Stats(d); ok(s.report()['games']['durak'] == {'solo': 1}, 'saved when the server is stopped'); s.close()
print('\nALL TESTS PASSED' if not bad else f'\n{bad} FAILED')
sys.exit(bool(bad))
