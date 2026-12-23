# Signing in, profiles, limits and leaving.  Run:  python3 test/accounts.test.py
import json, os, re, signal, socket, stat, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, ROOT)
sys.dont_write_bytecode = True
import tablesense_accounts as T
bad = 0
def ok(c, m):
    global bad
    bad += not c
    print('ok:' if c else 'FAIL:', m)
def why(f, *a):
    try: f(*a)
    except T.Refused as e: return e.why
now = [1798000000.0]
sent = []
P = lambda **k: {'name': 'Ana', 'username': 'Ana42', 'picture': 'crane', 'age': True, **k}

with tempfile.TemporaryDirectory() as d:
    a = T.Accounts(d, lambda to, code: sent.append((to, code)), lambda: now[0])
    ips = iter(range(10 ** 6))
    ask = lambda email, ip=None: a.ask(email, ip or f'10.{(n := next(ips)) >> 16}.{n >> 8 & 255}.{n & 255}')
    wrong = lambda: f'{(int(sent[-1][1]) + 1) % 10 ** 6:06d}'
    t = ask(' Ana@Example.com ')
    ok(sent[-1][0] == 'ana@example.com' and re.fullmatch(r'\d{6}', sent[-1][1]), 'a six-digit code goes to the address')
    ok(why(a.enter, 'another browser', sent[-1][1]) == 'old', 'a code works only in the browser that asked for it')
    ok(why(a.enter, t, wrong()) == 'code' and not a.newcomer(t) and why(a.create, t, P()) == 'old', 'a wrong code, and no account without a right one')
    ok(a.enter(t, sent[-1][1]) is None and a.newcomer(t), 'a new address may make an account')
    ok(why(a.enter, t, sent[-1][1]) == 'old', 'a code works once')
    ok(why(a.create, t, P(age=False)) == 'age' and why(a.create, t, P(age='yes')) == 'age', '13 or over')
    for k, v in (('username', 'ab'), ('username', 'a' * 21), ('username', 'ana b'), ('username', 'anä'), ('username', 'ana\n'), ('username', None), ('picture', 'nose'), ('picture', ['boat']), ('picture', None), ('name', ''), ('name', ' \u200b\u202e '), ('name', '<>'), ('name', 7)):
        try: r = why(a.create, t, P(**{k: v}))
        except TypeError as e: r = repr(e)
        ok(r == k, f'not a {k}: {v!r}')
    ok(why(a.create, t, P(username='Admin')) == 'taken', 'some usernames are kept back')
    s = a.create(t, P(name="  Ana\u202e  <b>O'Neil</b> "))
    me, _ = a.who(s)
    ok(a.me(me) == {'name': 'Ana bO’Neil/b', 'username': 'Ana42', 'picture': 'crane', 'since': '2026-12'}, 'the account, with a safe name')
    t = ask('ana@example.com'); s2 = a.enter(t, sent[-1][1])
    ok(s2 and a.who(s2)[0] == me and s2 != s, 'the same address comes back to the same account, on a second device')
    t = ask('bo@example.com'); a.enter(t, sent[-1][1])
    ok(why(a.create, t, P(username='aNA42')) == 'taken', 'a username is taken whatever the capitals')
    bo, _ = a.who(a.create(t, P(username='bo1', name='Bo')))
    ok(why(a.change, bo, P(username='ANA42')) == 'taken' and why(a.change, bo, P(username='BO1', name='B')) is None and a.me(bo)['username'] == 'BO1', 'changing a profile')

    t = ask('ana@example.com'); c = sent[-1][1]; w = wrong()
    ok([why(a.enter, t, x) for x in (w, None, 5, '\ud800', w)] == ['code'] * 4 + ['old'] and why(a.enter, t, c) == 'old', 'five guesses, then the code is dead')
    t = ask('old@example.com'); now[0] += 601
    ok(why(a.enter, t, sent[-1][1]) == 'old', 'a code lasts ten minutes')
    now[0] += 86400
    t = ask('slow@example.com'); a.enter(t, sent[-1][1]); now[0] += 1801
    ok(not a.newcomer(t) and why(a.create, t, P(username='slow')) == 'old', 'half an hour to fill in a profile')
    for x in (None, '', 'a', 'a@b', 'a@b.c, d@e.f', 'A <a@b.cc>', 'a@b.cc\nBcc: x@y.zz', 'a b@c.dd', 'a@' + 'b' * 200 + '.cc', 'é@b.cc', ['a@b.cc'], 'a@127.0.0.1'):
        ok(why(ask, x) == 'address', f'not an address: {str(x)[:30]!r}')

    ok([why(ask, 'v@example.com') for _ in range(4)] == [None] * 3 + ['often'], 'three codes an address in 15 minutes')
    r = []
    for _ in range(9): now[0] += 901; r.append(why(ask, 'v@example.com'))
    ok(r.count(None) == 7 and r[-1] == 'often', 'and ten in a day')
    ok([why(ask, f'w{i}@example.com', '9.9.9.9') for i in range(11)] == [None] * 10 + ['often'], 'ten codes a connection in an hour')
    ok([why(ask, f'x{i}@example.com', f'2001:db8:1:2:{i:x}::1') for i in range(11)][-1] == 'often', 'all of an IPv6 household counts as one')
    n = len(sent); now[0] += 86400
    r = [why(ask, f'y{i}@example.com') for i in range(82)]
    ok(len(sent) - n == 80 and r[-1] == 'full', '80 emails a day in all')
    ok(a.who(s)[0] == me, 'people already signed in do not notice')
    now[0] += 86400
    def broken(*_): raise OSError('ana@example.com')
    a.send, keep = broken, a.send
    ok(why(ask, 'z@example.com') == 'mail', 'an email that cannot be sent')
    a.send = keep

    now[0] += 50 * 86400
    ok(a.who(s) == (me, True) and a.who(s) == (me, False), 'a visit renews the sign-in, once a day at most')
    now[0] += 89 * 86400
    ok(a.who(s)[0] == me and a.who(s2)[0] is None, '90 days after the last visit it ends')
    many = []
    for i in range(22):
        now[0] += 9100; t = ask('bo@example.com'); many.append(a.enter(t, sent[-1][1]))
    ok(a.who(many[0])[0] is None and a.who(many[1])[0] is None and a.who(many[2])[0] == bo and a.who(many[-1])[0] == bo, 'twenty devices at most')
    a.leave(many[-1]); ok(a.who(many[-1])[0] is None and a.who(many[-2])[0] == bo, 'signing out here only')
    a.leave(many[-2], True); ok(all(a.who(x)[0] is None for x in many) and a.who(s)[0] == me, 'signing out everywhere, and nobody else')
    ok([why(a.change, bo, P(username='bo1')) for _ in range(31)][-1] == 'slow', 'thirty changes in ten minutes')
    ok(a.data(me)['profile']['username'] == 'Ana42' and 'example' not in json.dumps(a.data(me)), 'the download')
    raw = lambda: open(os.path.join(d, 'accounts.db'), 'rb').read()
    ok(b'example' not in raw() and s.encode() not in raw() and T.digest(s).encode() in raw(), 'no address and no sign-in can be read in the file')
    mail = a.fingerprint('ana@example.com').encode()
    ok(mail in raw(), 'only a fingerprint')
    a.delete(me)
    ok(a.who(s)[0] is None and a.me(me) is None and a.count() == 1 and mail not in raw() and b'Ana42' not in raw() and T.digest(s).encode() not in raw(), 'a deleted account leaves nothing in the file')
    t = ask('ana@example.com'); ok(a.enter(t, sent[-1][1]) is None, 'and its address is new again')
    two = [ask('twin@example.com') for _ in range(2)]
    for x, m in zip(two, sent[-2:]): a.enter(x, m[1])
    ok(a.create(two[0], P(username='twin1')) and why(a.create, two[1], P(username='twin2')) == 'old', 'one account an address')
    ok(all(stat.S_IMODE(os.stat(os.path.join(d, f)).st_mode) == 0o600 for f in ('accounts.db', 'accounts.key')), 'only the owner can read the files')
    a.close()
    a = T.Accounts(d, None, lambda: now[0]); ok(a.count() == 2 and a.me(bo)['username'] == 'bo1', 'kept through a restart'); a.close()
    ok(T.open_desk(d) is None, 'no accounts without a key for email')
    open(os.path.join(d, 'resend.key'), 'w').write('re_test_1234567890\n')
    x = T.open_desk(d); ok(x and x.prefix == '__Host-', 'with one there are'); x.accounts.close()
    os.remove(os.path.join(d, 'accounts.key')); ok(T.open_desk(d) is None and not os.path.exists(os.path.join(d, 'accounts.key')), 'a lost fingerprint key is not quietly replaced')
ok(T.open_desk('/nowhere/at/all') is None, 'no folder, no accounts')
js = open(os.path.join(ROOT, 'js', 'pictures.js')).read()
ok(tuple(re.findall(r"^    (\w+): \['", js, re.M)) == T.PICTURES, 'the same pictures here and in the browser')

def serve(d, *more):
    k = socket.socket(); k.bind(('127.0.0.1', 0)); port = k.getsockname()[1]; k.close()
    p = subprocess.Popen([sys.executable, '-B', os.path.join(ROOT, 'server.py'), '--port', str(port), '--stats', d, '--accounts', d, *more], stdout=subprocess.PIPE, text=True,
        preexec_fn=lambda: signal.signal(signal.SIGINT, signal.SIG_IGN))
    p.stdout.readline()
    return p, port
class Browser:
    def __init__(self, port): self.port, self.jar = port, {}
    def ask(self, path, data=None, **h):
        h = {'Sec-Fetch-Site': 'same-origin', **{k.replace('_', '-'): v for k, v in h.items()}}
        if self.jar: h['Cookie'] = '; '.join(f'{k}={v}' for k, v in self.jar.items())
        body = data if data is None or isinstance(data, bytes) else json.dumps(data).encode()
        try: r = urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{self.port}{path}', body, {k: v for k, v in h.items() if v is not None}), timeout=5)
        except urllib.error.HTTPError as e: r = e
        self.set = r.headers.get_all('Set-Cookie') or []
        for c in self.set:
            k, v = c.split(';')[0].split('=', 1)
            if 'Max-Age=0' in c: self.jar.pop(k, None)
            else: self.jar[k] = v
        self.headers = r.headers
        raw = r.read()
        try: return r.status, json.loads(raw)
        except ValueError: return r.status, raw

with tempfile.TemporaryDirectory() as d:
    p, port = serve(d, '--show-codes')
    code = lambda: p.stdout.readline().split()[-1]
    b, x = Browser(port), Browser(port)
    ok(b.ask('/api/me/') == (200, {}) and b.headers['Cache-Control'] == 'no-store', 'nobody is signed in, and no answer is stored')
    ok(b.ask('/api/me/code', {'email': 'ana@example.com'}) == (200, {}), 'asking for a code')
    ok(all('HttpOnly' in c and 'SameSite=Lax' in c and 'Path=/' in c for c in b.set), 'the cookie is out of reach of scripts and other sites')
    c = code()
    ok(x.ask('/api/me/in', {'code': c}) == (400, {'error': 'old'}), 'the code is no use to another browser')
    ok(b.ask('/api/me/in', {'code': c}) == (200, {'new': True}) and b.ask('/api/me/') == (200, {'new': True}), 'a right code')
    r = b.ask('/api/me/new', P()); ok(r[0] == 200 and r[1]['me']['name'] == 'Ana' and b.ask('/api/me/')[1] == r[1], 'an account')
    for h in ({'Sec_Fetch_Site': 'cross-site'}, {'Sec_Fetch_Site': 'same-site'}, {'Sec_Fetch_Site': 'none'}, {'Sec_Fetch_Site': None}, {'Sec_Fetch_Site': None, 'Origin': 'https://evil.example'}, {'Sec_Fetch_Site': None, 'Origin': 'null'}):
        ok(b.ask('/api/me/delete', {}, **h) == (403, {'error': 'not from here'}), f'turned away: {h}')
    ok(b.ask('/api/me/change', P(name='Anna'), Sec_Fetch_Site=None, Origin=f'http://127.0.0.1:{port}')[1]['me']['name'] == 'Anna', 'an older Safari is let in')
    ok(x.ask('/api/me/change', P())[0] == 401 and x.ask('/api/me/delete', {})[0] == 401 and x.ask('/api/me/data')[0] == 401, 'nothing for those not signed in')
    ok([b.ask('/api/me/change', m)[0] for m in (b'x' * 2001, b'\xff', b'[]', b'[' * 1990, b'')] == [413, 400, 400, 400, 400] and b.ask('/api/me/nothing', {})[0] == 404 and b.ask('/api/me/in')[0] == 404, 'broken requests')
    r = b.ask('/api/me/data'); ok(r[1]['profile']['name'] == 'Anna' and 'attachment' in b.headers['Content-Disposition'], 'the download')
    ok(b.ask('/api/stats', Authorization='Bearer ' + open(os.path.join(d, 'key')).read())[1]['accounts']['all'] == 1, 'the owner sees how many accounts there are')
    key = {'Authorization': 'Bearer ' + open(os.path.join(d, 'key')).read()}
    ok(b.ask('/api/stats')[0] == 404 and b.ask('/api/owner/find', {'text': ''})[0] == 404 and b.ask('/api/owner/claim', {})[0] == 404, 'an ordinary account sees nothing of the owner page')
    ok(x.ask('/api/owner/claim', {}, **key) == (401, {'error': 'out'}) and b.ask('/api/owner/claim', {}, Sec_Fetch_Site='cross-site', **key)[0] == 403, 'the link alone, or another site, makes no owner')
    ok(b.ask('/api/owner/claim', {}, **key)[1]['me'].get('owner') is True and b.ask('/api/me/')[1]['me']['owner'] and b.ask('/api/stats')[0] == 200, 'the owner, by account')
    ok(b.headers['Cache-Control'] == 'no-store' and b.ask('/api/stats')[1]['key'] is False and x.ask('/api/stats', **key)[1]['key'] is True, 'or by link')
    y = Browser(port); y.ask('/api/me/code', {'email': 'rude@example.com'}); y.ask('/api/me/in', {'code': code()}); y.ask('/api/me/new', P(name='Rude', username='rude1'))
    ok('owner' not in y.ask('/api/me/')[1]['me'] and y.ask('/api/stats')[0] == 404 and y.ask('/api/owner/remove', {'username': 'Ana42'})[0] == 404, 'somebody else is not the owner')
    ok(y.ask('/api/owner/claim', {}, **key) == (409, {'error': 'claimed'}) and b.ask('/api/owner/claim', {}, **key)[0] == 200, 'the link cannot make a second owner')
    ok(all(z.ask(f'/api/owner/{w}', {'username': 'Ana42', 'text': ''}, **key)[0] == 404 for z in (x, y) for w in ('find', 'rename', 'remove')) and b.ask('/api/me/')[1]['me']['name'] == 'Anna', 'and does nothing to accounts')
    ok(x.ask('/api/stats', **key)[1]['owner'] is False and b.ask('/api/stats')[1]['owner'] is True, 'the page knows which it is')
    f = b.ask('/api/owner/find', {'text': '@RU'})[1]['people']
    ok([p['username'] for p in f] == ['rude1'] and 'mail' not in f[0] and len(b.ask('/api/owner/find', {})[1]['people']) == 2 and b.ask('/api/owner/find', {'text': '*'})[1]['people'] == [], 'finding accounts')
    r = b.ask('/api/owner/rename', {'username': 'RUDE1'})[1]['username']
    ok(re.fullmatch(r'player\d{6}', r) and y.ask('/api/me/')[1]['me']['name'] == 'Player', 'a name taken away')
    ok(b.ask('/api/owner/remove', {'username': r})[0] == 200 and y.ask('/api/me/') == (200, {}) and b.ask('/api/owner/remove', {'username': r}) == (404, {'error': 'nobody'}) and b.ask('/api/owner/remove', {'username': 'ana42'})[0] == 409, 'an account removed, but never your own from there')
    ok(all(b.ask(f'/api/owner/{w}', m)[0] in (400, 404) for w in ('rename', 'remove') for m in ({}, {'username': None}, {'username': 5}, [])) and b.ask('/api/owner/find')[0] == 404, 'broken requests')
    s = b.ask('/api/stats')[1]['accounts']
    ok(s['steps'] == {'asked': 2, 'new': 2, 'back': 0, 'made': 2, 'left': 1} and s['days'][-1]['made'] == 2 and s['mails']['today'] == 2 and s['mails']['failed'] == 0, 'how far people get')
    old = dict(b.jar)
    b.ask('/api/me/code', {'email': 'ana@example.com'}); c1 = code(); first = dict(b.jar)
    b.ask('/api/me/code', {'email': 'ana@example.com'}); c2 = code()
    b.jar, second = first, b.jar
    ok(b.ask('/api/me/in', {'code': c1})[1] == {'error': 'old'}, 'only the newest code works')
    b.jar = second
    ok('me' in b.ask('/api/me/in', {'code': c2})[1], 'and it does')
    x.jar = old; ok(x.ask('/api/me/') == (200, {}) and not x.jar, 'signing in again ends the sign-in that was there')
    keep = dict(b.jar); ok(b.ask('/api/me/out', {}) == (200, {}) and not b.jar, 'signing out')
    b.jar = keep; ok(b.ask('/api/me/') == (200, {}), 'and the old cookie is worth nothing')
    for h in ('8.8.8.8',) : got = [Browser(port).ask('/api/me/code', {'email': f'q{i}@example.com'}, CF_Connecting_IP=h)[0] for i in range(11)]
    ok(got == [200] * 10 + [429] and Browser(port).ask('/api/me/code', {'email': 'r@example.com'}, CF_Connecting_IP='8.8.4.4')[0] == 200, 'connections are told apart behind the tunnel')
    p.terminate(); p.wait(10)
    ok(p.returncode == 0, 'stops tidily')
with tempfile.TemporaryDirectory() as d:
    p, port = serve(d); b = Browser(port)
    ok(b.ask('/api/me/') == (503, {'error': 'off'}) and b.ask('/api/me/code', {'email': 'a@b.cc'})[0] == 503 and b.ask('/')[0] == 200 and not os.path.exists(os.path.join(d, 'accounts.db')), 'without a key for email the site works and there are no accounts')
    p.terminate(); p.wait(10)
    open(os.path.join(d, 'resend.key'), 'w').write('re_test_1234567890'); open(os.path.join(d, 'accounts.db'), 'w').write('not a database at all, sadly' * 50)
    p, port = serve(d); b = Browser(port)
    ok(b.ask('/api/me/')[0] == 503 and b.ask('/')[0] == 200, 'a damaged file stops accounts and nothing else')
    p.terminate(); p.wait(10)

# what Resend is sent, without sending anything
class Reply:
    def __enter__(self): return self
    def __exit__(self, *_): pass
got = []
keep, urllib.request.urlopen = urllib.request.urlopen, lambda r, timeout: got.append(r) or Reply()
T.by_resend('re_abc')('ana@example.com', '012345')
urllib.request.urlopen = keep
m = json.loads(got[0].data); ok(m['to'] == ['ana@example.com'] and '012345' in m['text'] and got[0].headers['Authorization'] == 'Bearer re_abc' and 'tablesense.twenrick.com' in m['from'], 'the email')
sys.exit(1 if bad else 0)
