# Signing in, profiles, limits and leaving.  Run:  python3 test/accounts.test.py
import json, os, queue, re, signal, socket, stat, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request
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
    ask = lambda email, ip=None: a.ask(email, ip or f'10.{(n := next(ips)) >> 16}.{n >> 8 & 255}.{n & 255}')[0]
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
    mine = a.me(me); ok(re.fullmatch('[0-9a-f]{16}', mine.pop('id')) and mine == {'name': 'Ana bO’Neil/b', 'username': 'Ana42', 'picture': 'crane', 'since': '2026-12'}, 'the account, with a safe name')
    t = ask('ana@example.com'); s2 = a.enter(t, sent[-1][1])
    ok(s2 and a.who(s2)[0] == me and s2 != s, 'the same address comes back to the same account, on a second device')
    t = ask('bo@example.com'); a.enter(t, sent[-1][1])
    ok(why(a.create, t, P(username='aNA42')) == 'taken', 'a username is taken whatever the capitals')
    bo, _ = a.who(a.create(t, P(username='bo1', name='Bo')))
    ok(why(a.change, bo, P(username='ANA42')) == 'taken' and why(a.change, bo, P(username='BO1', name='B')) is None and a.me(bo)['username'] == 'BO1', 'changing a profile')


    # games, lessons and settings on two devices
    G = lambda n, what='chess-finished', **k: {'what': what, 'body': {'when': n, 'moves': ['e4'], **k}}
    L = lambda at, *done, rest=False: {'what': 'learn-go', 'body': {'at': at, 'done': list(done), 'rest': rest}}
    S = lambda v, what='chess-prefs': {'what': what, 'body': v}
    got = lambda r: {(w, v.get('when') if isinstance(v, dict) else None): v for w, v in ((x['what'], json.loads(x['body'])) for x in r['rows'])}
    ok(a.sync(me, 0, []) == {'rev': 0, 'rows': []}, 'an account begins empty')
    r = a.sync(me, 0, [G(5), G(7), L(2, 0, 1), S('{"level":"hard"}')])
    ok(r['rows'] == [] and r['rev'] > 0, 'what a device brings is not sent back to it')
    p = a.sync(me, 0, [])
    ok(set(got(p)) == {('chess-finished', 5), ('chess-finished', 7), ('learn-go', None), ('chess-prefs', None)} and got(p)['chess-prefs', None] == '{"level":"hard"}', 'a second device gets everything')
    ok(a.sync(me, p['rev'], [])['rows'] == [] and a.sync(bo, 0, [])['rows'] == [], 'then nothing more, and nobody else gets any of it')
    q = a.sync(me, p['rev'], [G(6), L(1, 0, 3), S('{"level":"easy"}')])
    ok(got(q) == {('learn-go', None): {'at': 1, 'done': [0, 1, 3], 'rest': False}}, 'lessons done on either count, and the device hears of it')
    p = a.sync(me, r['rev'], [])
    ok(set(got(p)) == {('chess-finished', 6), ('learn-go', None), ('chess-prefs', None)} and got(p)['chess-prefs', None] == '{"level":"easy"}', 'the first device gets only what is new; the last setting counts')
    n = p['rev']; q = a.sync(me, n, [L(1, 0)]); ok(got(q)['learn-go', None]['done'] == [0, 1, 3] and q['rev'] > n, 'a device that forgot lessons gets them back')
    ok(a.sync(me, q['rev'], [G(6, moves=['d4'])])['rows'] == [] and got(a.sync(me, 0, []))['chess-finished', 6]['moves'] == ['e4'], 'a finished game never changes')
    a.sync(me, 0, [{'what': 'chess-solved', 'body': ['1:2', '3:4']}]); q = a.sync(me, 0, [{'what': 'chess-solved', 'body': ['5:6']}])
    ok(got(q)['chess-solved', None] == ['1:2', '3:4', '5:6'], 'moments solved add up')
    ok(a.sync(me, 10 ** 9, [G(1)]) == {'again': True}, 'a browser that knows more than this copy starts again')
    before = a.sync(me, 0, [])
    junk = [None, 5, {}, {'what': 7}, {'what': ['chess-finished']}, S('x', 'ts-me'), S('x', 'light'), S(5), S('x' * 3000), S(None), G('5'), G(True), G(-1), G(0), G(1.5), G(2 ** 60), {'what': 'go-finished', 'body': []}, G(99, big='x' * 120000), G(98, z=float('nan')),
            {'what': 'learn-go', 'body': {'at': 'x', 'done': []}}, {'what': 'learn-go', 'body': {'at': 1, 'done': [True]}}, {'what': 'learn-go', 'body': {'at': 1, 'done': [-1]}}, {'what': 'learn-go', 'body': {'at': 1, 'done': [0] * 500}}, {'what': 'learn-tennis', 'body': {'at': 1, 'done': []}}, {'what': 'chess-solved', 'body': [5]}, {'what': 'chess-solved', 'body': ['x' * 50]}]
    r = a.sync(me, 0, junk + [G(8, 'go-finished')])
    ok(got(r) == got(before) and got(a.sync(me, 0, [])).keys() - got(before).keys() == {('go-finished', 8)}, 'what makes no sense is left out, and the rest is kept')
    a.sync(me, 0, [G(100 + i) for i in range(30)]); k = sorted(w for x, w in got(a.sync(me, 0, [])) if x == 'chess-finished')
    ok(k == list(range(110, 130)), 'the last twenty games of each kind')
    for w in ('bg', 'go'): a.sync(me, 0, [G(1000 + i, f'{w}-finished', x='y' * 40000) for i in range(20)])
    size = sum(len(x['body']) for x in a.sync(me, 0, [])['rows'])
    ok(900000 < size <= T.MAX_KEPT and ('bg-finished', 1019) in got(a.sync(me, 0, [])), f'a million letters at most, the oldest games go first: {size}')
    now[0] += 700; ok([why(a.sync, bo, 0, []) for _ in range(301)][-2:] == [None, 'slow'], 'not without end'); now[0] += 700
    u = a.data(me); ok('id' not in u['profile'] and len(u['games, lessons and settings']['go-finished']) > 5 and u['games, lessons and settings']['learn-go']['done'] == [0, 1, 3], 'the download has it all')

    # the owner's list
    with a.db: a.db.executemany("INSERT INTO people (mail, username, handle, name, picture, since) VALUES (?, ?, ?, 'L', 'boat', '2026-12')", [(f'l{i}', f'list{i}', f'list{i}') for i in range(30)])
    ok(len(a.find('')) == a.count() > 30 and a.find('')[0]['username'] == 'list29' and len(a.find('LIST')) == 30 and not any('mail' in p for p in a.find('')), 'every account, the newest first, and no address')
    with a.db: a.db.execute("DELETE FROM people WHERE handle GLOB 'list*'")

    # friends
    def make(n):
        now[0] += 400; k = ask(f'{n}@friends.example'); a.enter(k, sent[-1][1]); return a.who(a.create(k, P(username=n, name=n.title())))[0]
    f1, f2, f3 = make('fay'), make('gus'), make('hal')
    do = lambda who, what, u, **k: a.befriend(who, what, {'username': u, **k})
    look = lambda who, u: a.look(who, {'username': u}, '1.1.1.1')['person']['how']
    names = lambda who, k: [x['username'] for x in a.company(who)[k]]
    ok(look(f1, 'GUS') == 'none' and look(f1, '@gus') == 'none' and look(f1, 'fay') == 'you' and [why(look, f1, x) for x in ('gu', 'gus ', 'nobody1', '', None, 5, 'g' * 99)] == ['nobody', None, 'nobody', 'nobody', 'nobody', 'nobody', 'nobody'], 'found only by the exact username')
    do(f1, 'ask', 'gus')
    ok(look(f1, 'gus') == 'asked' and look(f2, 'fay') == 'asks' and names(f2, 'asks') == ['fay'] and names(f1, 'asked') == ['gus'] and a.here(f2, {})['waiting'] == 1 and names(f1, 'friends') == [], 'a request waits')
    do(f2, 'answer', 'fay')
    ok(look(f1, 'gus') == 'asked' and names(f2, 'asks') == [] and look(f2, 'fay') == 'none' and a.here(f2, {})['waiting'] == 0, 'a refusal is not told')
    do(f1, 'ask', 'gus'); ok(names(f2, 'asks') == [], 'and the request cannot be repeated')
    now[0] += 31 * 86400; do(f1, 'ask', 'gus'); ok(names(f2, 'asks') == ['fay'], 'until a month has passed')
    do(f2, 'ask', 'fay'); ok(names(f1, 'friends') == ['gus'] and names(f2, 'friends') == ['fay'] and names(f1, 'asked') == [] and look(f1, 'gus') == 'friend', 'two who ask each other are friends')
    do(f3, 'answer', 'fay', yes=True); do(f1, 'answer', 'hal', yes=True); ok(names(f3, 'friends') == [], 'no friends without a request')
    a.here(f2, {'game': 'chess', 'page': 'learn'}); g = a.company(f1)['friends'][0]
    ok(g['here'] and (g['game'], g['page']) == ('chess', 'learn') and 'last' not in g and not any('id' in g or 'mail' in g for _ in g), 'a friend is here')
    a.here(f2, {'game': '<b>', 'page': ['x']}); g = a.company(f1)['friends'][0]; ok(g['game'] == g['page'] == '', 'only games there are')
    now[0] += 40; ok(a.here(f2, {'away': True})['friends'], 'a page nobody looks at is answered')
    now[0] += 6; g = a.company(f1)['friends'][0]; ok('here' not in g and re.fullmatch(r'\d{4}-\d\d-\d\d', g['last']), 'and then was')
    a.here(f2, {}); a.choose(f2, {'online': False, 'findable': 'no'}); g = a.company(f1)['friends'][0]
    ok('here' not in g and 'last' not in g and a.company(f2)['findable'] is True, 'unless they would rather not say')
    a.choose(f2, {'online': True, 'findable': False})
    ok(why(look, f3, 'gus') == 'nobody' and why(do, f3, 'ask', 'gus') == 'nobody' and look(f1, 'gus') == 'friend', 'not to be found, except by friends')
    ok([why(do, f3, w, 'gus') for w in ('block', 'unfriend', 'answer')] == ['nobody'] * 3 and names(f3, 'blocked') == [], 'nor by blocking, which would show the name and picture')
    do(f2, 'ask', 'hal'); do(f3, 'block', 'gus'); ok(names(f3, 'blocked') == ['gus'] and names(f3, 'asks') == [], 'but somebody who asks can be blocked')
    do(f3, 'unblock', 'gus'); ok(names(f3, 'blocked') == [] and why(do, f3, 'block', 'gus') == 'nobody', 'and once unblocked is not to be found again')
    link = a.company(f2)['link']
    ok(a.look(None, {'link': link}, '1.1.1.1')['person'] == {'username': 'gus', 'name': 'Gus', 'picture': 'crane', 'how': 'none'} and why(a.look, None, {'username': 'fay'}, '1.1.1.1') == 'out', 'a link says whose it is, a username only to those signed in')
    a.befriend(f3, 'befriend', {'link': link}); a.befriend(f2, 'befriend', {'link': link})
    ok(names(f3, 'friends') == ['gus'] and sorted(names(f2, 'friends')) == ['fay', 'hal'], 'friends by link, but not with yourself')
    a.relink(f2); ok([why(a.look, f1, {'link': x}, '1.1.1.1') for x in (link, '', None, 5, 'x')] == ['link'] * 5 and why(a.befriend, f1, 'befriend', {'link': link}) == 'link' and why(a.befriend, f1, 'befriend', {}) == 'link', 'an old link is worth nothing')
    link = a.company(f2)['link']
    do(f2, 'block', 'fay')
    ok(names(f1, 'friends') == [] and names(f2, 'friends') == ['hal'] and names(f2, 'blocked') == ['fay'] and why(look, f1, 'gus') == 'nobody' and look(f2, 'fay') == 'blocked', 'blocking ends it')
    ok(why(do, f1, 'ask', 'gus') == 'nobody' and why(do, f1, 'block', 'gus') == 'nobody' and why(a.look, f1, {'link': link}, '1.1.1.1') == 'link' and why(a.befriend, f1, 'befriend', {'link': link}) == 'link' and why(do, f1, 'ask', 'nobody1') == 'nobody', 'and the other sees nobody there')
    do(f2, 'ask', 'fay'); ok(names(f1, 'asks') == [], 'no asking somebody you have blocked')
    do(f2, 'unblock', 'fay'); a.choose(f2, {'findable': True}); ok(look(f1, 'gus') == 'none' and names(f1, 'friends') == [], 'unblocked, and not friends again by itself')
    do(f2, 'unfriend', 'hal'); ok(names(f3, 'friends') == [], 'no longer friends')
    ok(why(do, f1, 'ask', 'fay') == 'yourself' and why(do, f1, 'block', 'fay') == 'yourself', 'nor with yourself')
    now[0] += 700
    a.sync(f1, 0, [{'what': 'played', 'body': {'when': i + 1, 'game': 'go' if i % 3 else 'chess', 'x': 1}} for i in range(9)] + [{'what': 'played', 'body': {'when': 50, 'game': 'tennis'}}, G(1), G(2, 'bg-finished')])
    ok(a.company(f1)['favourites'] == [{'game': 'go', 'n': 6}, {'game': 'chess', 'n': 3}, {'game': 'backgammon', 'n': 1}] and a.company(f1)['finished'] == {'go': 6, 'chess': 3, 'backgammon': 1} and 'finished' not in str(a.company(f1)['friends']) and not any(r['what'] == 'played' for r in a.sync(f1, 0, [])['rows']), 'the games played most')
    with a.db:
        for i in range(210): a.db.execute("INSERT INTO people (id, mail, username, handle, name, picture, since) VALUES (?, ?, ?, ?, 'N', 'boat', '')", (5000 + i, f'm{i}', f'many{i}', f'many{i}'))
        a.db.executemany('INSERT INTO asks (person, whom, day) VALUES (?, ?, ?)', [(5000 + i, f3, a.today()) for i in range(100)])
        a.db.executemany('INSERT INTO friends VALUES (?, ?)', [(f2, 5000 + i) for i in range(200)])
    ok(why(do, f1, 'ask', 'hal') == 'busy' and why(do, 5000, 'answer', 'gus') is None and why(a.befriend, f1, 'befriend', {'link': a.company(f2)['link']}) == 'many', 'neither too many requests nor friends without end')
    r = []
    for i in range(21): now[0] += 61; r.append(why(do, f1, 'ask', f'many{i}'))
    ok(r == [None] * 20 + ['asked'], 'twenty requests at a time')
    now[0] += 700; ok([why(do, f1, 'unfriend', 'hal') for _ in range(31)][-2:] == [None, 'slow'] and [why(look, f1, 'hal') for _ in range(31)][-2:] == [None, 'slow'], 'nor changes or looks without end')
    u = a.data(f1); ok(len(u['people']['requests from you']) == 20 and u['people']['can be found by username'] is True and u['games, lessons and settings']['played'][0] == {'when': 1, 'game': 'chess'}, 'all of it can be downloaded')
    s0 = time.perf_counter(); a.company(f2); s0 = time.perf_counter() - s0; ok(s0 < .5, f'200 friends in {s0 * 1000:.0f} ms')
    a.delete(f1); a.delete(f2); a.delete(f3)
    ok(not any(a.db.execute(f'SELECT 1 FROM {t} WHERE person IN (?, ?, ?)', (f1, f2, f3)).fetchone() for t in ('friends', 'asks', 'blocks', 'social', 'kept', 'revs')), 'a deleted account leaves no friends behind')
    with a.db: a.db.execute('DELETE FROM people WHERE id >= 5000')

    t = ask('ana@example.com'); c = sent[-1][1]; w = wrong()
    ok([why(a.enter, t, x) for x in (w, None, 5, '\ud800', w)] == ['code'] * 4 + ['old'] and why(a.enter, t, c) == 'old', 'five guesses, then the code is dead')
    t = ask('old@example.com'); now[0] += 601
    ok(why(a.enter, t, sent[-1][1]) == 'old', 'a code lasts ten minutes')
    now[0] += 86400
    t = ask('slow@example.com'); a.enter(t, sent[-1][1]); now[0] += 1801
    ok(not a.newcomer(t) and why(a.create, t, P(username='slow')) == 'old', 'half an hour to fill in a profile')
    for x in (None, '', 'a', 'a@b', 'a@b.c, d@e.f', 'A <a@b.cc>', 'a@b.cc\nBcc: x@y.zz', 'a b@c.dd', 'a@' + 'b' * 200 + '.cc', 'é@b.cc', ['a@b.cc'], 'a@127.0.0.1'):
        ok(why(ask, x) == 'address', f'not an address: {str(x)[:30]!r}')

    ok([why(ask, 'v@example.com', '6.6.6.6') for _ in range(4)] == [None] * 3 + ['often'], 'three codes an address in 15 minutes')
    ok([why(ask, 'v@example.com') for _ in range(6)] == [None] * 5 + ['often'], 'eight an hour from everywhere'); now[0] += 3601
    r = []
    for _ in range(18): now[0] += 901; r.append(why(ask, 'v@example.com'))
    ok(r == [None] * 12 + ['often'] * 6, 'and twenty in a day, from everywhere')
    now[0] += 86400; r = []
    for _ in range(7): now[0] += 901; r.append(why(ask, 'v@example.com', '7.7.7.7'))
    ok(r == [None] * 6 + ['often'] and why(ask, 'v@example.com') is None, 'six from one connection, which keeps nobody else from signing in')
    ok([why(ask, f'w{i}@example.com', '9.9.9.9') for i in range(11)] == [None] * 10 + ['often'], 'ten codes a connection in an hour')
    ok([why(ask, f'x{i}@example.com', f'2001:db8:1:2:{i:x}::1') for i in range(11)][-1] == 'often', 'all of an IPv6 household counts as one')
    now[0] += 86400; r = []
    for i in range(41):
        if i % 10 == 0: now[0] += 3601
        r.append(why(ask, f'k{i}@example.com', f'2001:db8:1:{i:x}::1'))
    ok(r == [None] * 40 + ['often'] and why(ask, 'k99@example.com', '2001:db8:2::1') is None, 'nor can somebody with many IPv6 connections go on for ever')
    ok(T.area('2001:db8:1:2::3') == '2001:db8:1::/48' and T.area('9.9.9.9') == '9.9.9.9' and T.area('nonsense') == 'unknown', 'how wide that is')
    now[0] += 86400 - now[0] % 86400
    def told(email):  # what came of it, and whether an email went out
        n = len(sent)
        try: known = a.ask(email, f'11.0.{len(sent) & 255}.{next(ips) & 255}')[1]
        except T.Refused as e: known = e.why
        for _ in range(100):
            if len(sent) > n or (known and email[0] == 'y'): break
            time.sleep(.01)
        return known, len(sent) - n
    ok([told(f'y{i}@example.com') for i in range(50)] == [(False, 1)] * 50, 'fifty emails a day to new addresses')
    ok(told('y50@example.com') == (True, 0) and told('ana@example.com') == (True, 1), 'after that only to people with an account, and the answer is the same')
    with a.db: a.db.execute('UPDATE mails SET n = 80')
    ok(told('ana@example.com') == ('full', 0), '80 in all')
    L = T.Limits(lambda: now[0]); keep, T.MAX_COUNTED = T.MAX_COUNTED, 100
    ok(all(L.ok(i, ((1, 60),)) for i in range(500)) and len(L.seen) <= 100 and not L.ok(499, ((1, 60),)), 'a flood of strangers turns nobody away'); T.MAX_COUNTED = keep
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
    a.leave(many[-1]); ok(a.who(many[-1])[0] is None and a.who(many[-2])[0] == bo and a.who(s)[0] == me, 'signing out here only, and nobody else')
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
    for line in p.stdout:  # what is wrong with the accounts comes before it listens
        if line.startswith('Serving'): break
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
    me = b.ask('/api/me/')[1]['me']; put = [{'what': 'go-finished', 'body': {'when': 3, 'friend': '\ud83d', 'x': 'é' * 1500}}]
    y = b.ask('/api/me/sync', {'id': me['id'], 'rev': 0, 'put': put}); z = b.ask('/api/me/sync', {'id': me['id'], 'rev': 0, 'put': []})
    ok(y[0] == 200 and y[1]['rows'] == [] and json.loads(z[1]['rows'][0]['body']) == put[0]['body'], 'a game kept and fetched')
    ok(b.ask('/api/me/data')[0] == 200 and len(b.ask('/api/me/data')[1]['games, lessons and settings']['go-finished']) == 1, 'and downloaded, odd letters and all')
    ok(b.ask('/api/me/sync', {'id': 'x', 'rev': 0, 'put': []}) == (409, {'error': 'other'}) and Browser(port).ask('/api/me/sync', {'id': me['id'], 'rev': 0, 'put': ['x' * 300000]}) == (401, {'error': 'out'}), 'not for another account, nor for nobody')
    ok([b.ask('/api/me/sync', m)[0] for m in ({'id': me['id']}, {'id': me['id'], 'rev': '0', 'put': []}, {'id': me['id'], 'rev': -1, 'put': []}, {'id': me['id'], 'rev': 0, 'put': {}}, [])] == [400] * 5 and b.ask('/api/me/sync', {'id': me['id'], 'rev': 0, 'put': []}, Sec_Fetch_Site='cross-site')[0] == 403 and b.ask('/api/me/sync')[0] == 404, 'broken requests, and other sites')
    n = Browser(port)
    ok(all(n.ask(f'/api/me/{w}', {'username': 'ana42', 'yes': True})[0] == 401 for w in ('find', 'here', 'ask', 'answer', 'befriend', 'unfriend', 'block', 'unblock', 'set', 'link', 'invite', 'decline', 'uninvite', 'result')) and n.ask('/api/me/friends')[0] == 401, 'friends are for those signed in')
    r = b.ask('/api/me/friends'); ok(r[0] == 200 and n.ask('/api/me/find', {'link': r[1]['link']})[1]['person']['name'] == 'Anna' and b.ask('/api/me/here', {'game': 'go', 'page': 'play'}) == (200, {'waiting': 0, 'friends': False, 'invites': []}), 'but a friend link opens for anyone')
    ok(b.ask('/api/me/set', {'online': False})[1]['online'] is False and b.ask('/api/me/link', {})[1]['link'] != r[1]['link'] and b.ask('/api/me/ask', {'username': 'ana42'}) == (409, {'error': 'yourself'}) and b.ask('/api/me/ask', {'username': 'ana42'}, Sec_Fetch_Site='cross-site')[0] == 403 and b.ask('/api/me/here')[0] == 404, 'choices, a new link, and only from our pages')
    js = open(os.path.join(ROOT, 'js', 'sync.js')).read(); names = lambda k: set(re.findall(r"'([\w-]+)'", re.search(rf'const {k} = \[(.*?)\]', js)[1]))
    ok(names('FINISHED') == T.FINISHED and names('SETTINGS') == T.SETTINGS and names('SOLVED') == T.SOLVED and T.PLAYED == {'played'} and f"'played'" in js, 'the browser and the server keep the same things')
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

# playing friends: invitations, who is at the table, and results. Cy is a stranger, Di and Ana have fallen out
class Seats(T.NoTables):
    now, ever = {}, {}  # table -> {browser: account}
    def at(self, room, person): return person in self.now.get(room, {}).values()
    def who(self, room, peer, person): return self.ever.get(room, {}).get(peer)
    def sit(self, room, **who): self.now[room] = who; self.ever.setdefault(room, {}).update(who)
with tempfile.TemporaryDirectory() as d:
    now = [1798000000.0]; a = T.Accounts(d, lambda *_: None, lambda: now[0]); t = a.tables = Seats()
    with a.db:
        for i, n in enumerate(('ana', 'bo', 'cy', 'di'), 1):
            a.db.execute("INSERT INTO people (mail, username, handle, name, picture, since) VALUES (?, ?, ?, ?, 'boat', '2026-12')", (n, n, n, n.title()))
        a.db.executemany('INSERT INTO friends VALUES (?, ?)', [(1, 2), (2, 1), (1, 4), (4, 1)])
    ana, bo, cy, di = 1, 2, 3, 4
    got = lambda who: [(i['username'], i['game'], i['room']) for i in a.here(who, {})['invites']]
    inv = lambda who, to, game='go', room='AAAAA': a.invite(who, 'invite', {'username': to, 'game': game, 'room': room})
    ok(why(inv, ana, 'bo') == 'table', 'only to a table you are at')
    t.sit('AAAAA', a=ana)
    ok([why(inv, ana, 'cy'), why(inv, ana, 'nobody1'), why(inv, ana, 'ana'), why(inv, ana, 'bo', '<b>'), why(inv, ana, 'bo', 'go', '../..'), why(inv, ana, 'bo', ['go']), why(inv, ana, None)] == ['nobody', 'nobody', 'nobody', 'table', 'table', 'table', 'nobody'], 'only friends, and only our games and tables')
    inv(ana, 'bo'); ok(got(bo) == [('ana', 'go', 'AAAAA')] and got(di) == got(cy) == got(ana) == [] and a.company(ana)['friends'][0]['invited'] == 'yes', 'the friend is told, and nobody else')
    t.now['AAAAA'] = {}; ok(got(bo) == [], 'not while the table is empty'); t.sit('AAAAA', a=ana); ok(len(got(bo)) == 1, 'and again after a reload')
    a.invite(bo, 'decline', {'username': 'ana'}); a.invite(ana, 'uninvite', {}); inv(ana, 'bo'); ok(got(bo) == [] and a.company(ana)['friends'][0]['invited'] == 'no', 'after a no they are left alone, and the other sees it')
    now[0] += 601; inv(ana, 'bo'); ok(len(got(bo)) == 1, 'for ten minutes'); now[0] += 601; ok(got(bo) == [], 'an invitation runs out')
    inv(ana, 'bo'); a.invite(ana, 'uninvite', {}); ok(got(bo) == [], 'taken back')
    inv(ana, 'bo'); t.sit('AAAAA', a=ana, b=bo); ok(got(bo) == [], 'done with once you are at the table'); t.sit('AAAAA', a=ana)
    inv(ana, 'bo'); inv(ana, 'di'); a.befriend(di, 'block', {'username': 'ana'}); ok(got(di) == [] and got(bo) and why(inv, ana, 'di') == 'nobody', 'blocking ends it')
    now[0] += 700; ok([why(inv, ana, 'bo') for _ in range(21)][-1] == 'slow', 'twenty in ten minutes')
    # who is who
    t.sit('BBBBB', a=ana, b=bo, c=cy, d=di)
    f = a.faces({'a': ana, 'b': bo, 'c': cy, 'd': di, 'x': None, 'z': 99})
    ok(f['a'] == {'b': {'name': 'Bo', 'picture': 'boat', 'how': 'friend', 'username': 'bo'}, 'c': {'name': 'Cy', 'picture': 'boat', 'how': 'none'}}, 'friends by username, others by name, and somebody who has blocked you like anyone without an account')
    ok('a' not in f['d'] and set(f['x']) == set(f['z']) == {'a', 'b', 'c', 'd'} and all(set(c) == {'name', 'picture'} for c in f['x'].values()), 'and without an account you see name and picture')
    peer = lambda who, what, p, room='BBBBB', **k: a.befriend(who, what, {'room': room, 'peer': p, **k})
    a.choose(cy, {'findable': False}); peer(ana, 'ask', 'c')
    ok(a.faces({'a': ana, 'c': cy}) == {'a': {'c': {'name': 'Cy', 'picture': 'boat', 'how': 'asked'}}, 'c': {'a': {'name': 'Ana', 'picture': 'boat', 'how': 'asks'}}}, 'ask somebody at the table')
    ok(a.company(ana)['asked'] == [{'username': '', 'name': 'Cy', 'picture': 'boat'}] and 'cy' not in json.dumps(a.data(ana)['people']) and why(peer, bo, 'block', 'c') == 'nobody', 'without learning a username they keep to themselves')
    peer(cy, 'answer', 'a', yes=True); ok(a.faces({'a': ana, 'c': cy})['a']['c'] == {'name': 'Cy', 'picture': 'boat', 'how': 'friend', 'username': 'cy'}, 'and they say yes')
    ok([why(peer, bo, 'ask', p, r) for p, r in (('q', 'BBBBB'), ('c', 'AAAAA'), (None, 'BBBBB'), ('c', None), (['c'], 'BBBBB'), ('b', 'BBBBB'))] == ['nobody'] * 5 + ['yourself'] and why(peer, ana, 'ask', 'd') == 'nobody', 'nobody else that way')
    # results
    said = lambda who, p, won, i='1', room='BBBBB', game='go': a.result(who, {'room': room, 'game': game, 'id': i, 'with': [[p, won]]})
    both = lambda who, u: next(f['together'] for f in a.company(who)['friends'] if f['username'] == u)
    said(ana, 'b', 'me'); ok(both(ana, 'bo') == [], 'one report is not enough'); said(ana, 'b', 'me'); ok(both(ana, 'bo') == [], 'nor the same one twice')
    said(bo, 'a', 'them'); ok(both(ana, 'bo') == [{'game': 'go', 'won': 1, 'lost': 0, 'neither': 0}] and both(bo, 'ana') == [{'game': 'go', 'won': 0, 'lost': 1, 'neither': 0}], 'both say so, and it is kept')
    said(ana, 'b', 'me'); said(bo, 'a', 'them'); ok(both(ana, 'bo')[0]['won'] == 1, 'once')
    said(ana, 'b', 'me', '2'); said(bo, 'a', 'me', '2'); said(ana, 'b', 'me', '3'); now[0] += 601; said(bo, 'a', 'them', '3'); ok(both(ana, 'bo')[0]['won'] == 1, 'not if they disagree, or much later')
    said(ana, 'b', '', '4'); said(bo, 'a', '', '4'); said(bo, 'a', 'me', '5', game='chess'); said(ana, 'b', 'them', '5', game='chess'); ok(both(ana, 'bo') == [{'game': 'go', 'won': 1, 'lost': 0, 'neither': 1}, {'game': 'chess', 'won': 0, 'lost': 1, 'neither': 0}], 'draws, and each game by itself')
    said(bo, 'c', 'me', '6'); said(cy, 'b', 'them', '6'); ok(a.one('SELECT COUNT(*) FROM together')[0] == 3, 'only between friends')
    t.now['BBBBB'] = {'b': bo}; said(ana, 'b', 'me', '7'); said(bo, 'a', 'them', '7'); ok(both(ana, 'bo')[0]['won'] == 1, 'only from the table')
    ok([why(a.result, ana, m) for m in ({}, {'room': 'BBBBB', 'game': 'go', 'id': '1', 'with': [['b']]}, {'room': 'BBBBB', 'game': 'go', 'id': 1, 'with': []}, {'room': 'BBBBB', 'game': 'x', 'id': '1', 'with': []}, {'room': 'BBBBB', 'game': 'go', 'id': '1', 'with': [['b', 'us']]}, {'room': 'BBBBB', 'game': 'go', 'id': '1', 'with': [['b', 'me']] * 4})] == ['bad message'] * 6, 'nonsense')
    ok([(g['with'], g['game'], g['won by']) for g in a.data(bo)['games with friends']].count(('ana', 'chess', 'you')) == 1 and len(a.data(bo)['games with friends']) == 3, 'the download')
    a.befriend(bo, 'unfriend', {'username': 'ana'}); ok(a.one('SELECT COUNT(*) FROM together')[0] == 0, 'gone with the friendship')

# two browsers and a real table
with tempfile.TemporaryDirectory() as d:
    p, port = serve(d, '--show-codes'); lines = queue.Queue(); threading.Thread(target=lambda: [lines.put(l) for l in p.stdout], daemon=True).start()
    def code():
        while not (m := re.search(r'code: (\d{6})', lines.get(timeout=5))): pass
        return m[1]
    def join(name):
        b = Browser(port); b.ask('/api/me/code', {'email': f'{name}@example.com'}); b.ask('/api/me/in', {'code': code()}); b.ask('/api/me/new', {'name': name.title(), 'username': name, 'picture': 'boat', 'age': True}); return b
    def sit(b, room, key, **h):
        r = urllib.request.Request(f'http://127.0.0.1:{port}/api/rooms/{room}/events?key={key * 28}', headers={'Cookie': '; '.join(f'{k}={v}' for k, v in b.jar.items()), 'Sec-Fetch-Site': 'same-origin', **h})
        s = urllib.request.urlopen(r, timeout=5); heard = []
        threading.Thread(target=lambda: [heard.append(json.loads(l[6:])) for l in s if l.startswith(b'data: ')], daemon=True).start()
        return heard
    ana, bo = join('ana'), join('bob'); link = ana.ask('/api/me/friends')[1]['link']
    A = sit(ana, 'CCCCC', 'a'); B = sit(bo, 'CCCCC', 'b'); time.sleep(.4)
    ida, idb = A[0]['you'], B[0]['you']
    ok([m for m in A if 'who' in m][-1] == {'who': {idb: {'name': 'Bob', 'picture': 'boat', 'how': 'none'}}}, 'the server says who sits opposite')
    ok(bo.ask('/api/me/ask', {'room': 'CCCCC', 'peer': ida})[0] == 200, 'asked from the table'); time.sleep(.2); ok(A[-1]['who'][idb]['how'] == 'asks' and B[-1]['who'][ida]['how'] == 'asked', 'both see it at once')
    ana.ask('/api/me/answer', {'room': 'CCCCC', 'peer': idb, 'yes': True}); time.sleep(.2); ok(A[-1]['who'][idb].get('username') == 'bob', 'and the answer')
    X = sit(ana, 'DDDDD', 'x', **{'Sec-Fetch-Site': 'same-site'}); Y = sit(Browser(port), 'DDDDD', 'y'); time.sleep(.3); ok(not any('who' in m for m in X + Y), 'nobody is named by a page that is not ours')
    X = sit(ana, 'EEEEE', 'p'); time.sleep(.2); ok(ana.ask('/api/me/invite', {'username': 'bob', 'game': 'chess', 'room': 'EEEEE'})[0] == 200 and bo.ask('/api/me/here', {})[1]['invites'] == [{'username': 'ana', 'name': 'Ana', 'picture': 'boat', 'game': 'chess', 'room': 'EEEEE'}], 'an invitation to a real table')
    for b, o, w in ((ana, idb, 'me'), (bo, ida, 'them')): b.ask('/api/me/result', {'room': 'CCCCC', 'game': 'chess', 'id': '0', 'with': [[o, w]]})
    ok(ana.ask('/api/me/friends')[1]['friends'][0]['together'] == [{'game': 'chess', 'won': 1, 'lost': 0, 'neither': 0}], 'and a result')
    def gone(b, room, key):
        r = urllib.request.Request(f'http://127.0.0.1:{port}/api/rooms/{room}/events?key={key * 28}', headers={'Cookie': '; '.join(f'{k}={v}' for k, v in b.jar.items()), 'Sec-Fetch-Site': 'same-origin'})
        s = urllib.request.urlopen(r, timeout=5); y = [json.loads(s.readline()[6:]), s.readline()][0]; urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{port}/api/rooms/{room}/leave?key={key * 28}&stream={y["stream"]}', b'')); return y['you']
    H = sit(Browser(port), 'HHHHH', 'h'); time.sleep(.2); left = gone(bo, 'HHHHH', 'i'); time.sleep(2.4); N = sit(ana, 'HHHHH', 'j'); time.sleep(.3)
    ok(left not in H[-1]['who'] or H[-1]['who'][left]['name'] == 'Bob', 'whoever was there with them may still know them'); ok(left not in N[1]['peers'] and N[-1]['who'] == {} and ana.ask('/api/me/ask', {'room': 'HHHHH', 'peer': left})[0] == 404, 'but not somebody who came later')
    ok([ana.ask('/api/me/' + w, {'username': '\ud800', 'link': '\ud800'})[0] in (400, 404) for w in ('find', 'befriend', 'unblock', 'decline')] == [True] * 4 and ana.ask('/api/me/ask', {'peer': 'a' * 16})[0] >= 400, 'half a letter, or a place without a table, is refused politely')
    # many people at once, and nothing gets stuck
    done = []
    def busy(b, room, key):
        for i in range(12):
            try: sit(b, room, key)
            except urllib.error.HTTPError: pass  # told to slow down
            b.ask('/api/me/here', {}); b.ask('/api/me/friends')
        done.append(1)
    th = [threading.Thread(target=busy, args=(b, r, k)) for b, r, k in ((ana, 'FFFFF', 'a'), (bo, 'FFFFF', 'b'), (ana, 'GGGGG', 'c'), (bo, 'GGGGG', 'd'))]
    [x.start() for x in th]; [x.join(20) for x in th]; ok(len(done) == 4, 'nothing waits for ever')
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
