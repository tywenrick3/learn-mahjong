// What the browser sends to an account and takes from it, with a made-up server.  Run:  node test/sync.test.js
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; process.exitCode = 1; } console.log(c ? 'ok:' : 'FAIL:', m); };
let S = {}, me = { id: 'ana' }, asked = [], answer = () => ({ rev: 1, rows: [] });
global.localStorage = new Proxy({ getItem: k => (k in S ? S[k] : null), setItem: (k, v) => { S[k] = String(v); }, removeItem: k => { delete S[k]; } }, { ownKeys: () => Object.keys(S), getOwnPropertyDescriptor: (t, k) => ({ configurable: true, enumerable: true, value: S[k] }) });
global.people = { get me() { return me; }, check: async () => { me = null; }, ask: async (what, m) => { asked.push(JSON.parse(JSON.stringify(m))); return answer(m); } };
global.document = { hidden: false }; global.location = { pathname: '/chess/' };
const sync = require('../js/sync.js');
const put = o => { for (const k in o) S[k] = JSON.stringify(o[k]); }, get = k => (k in S ? JSON.parse(S[k]) : undefined);
const begin = o => { S = {}; me = { id: 'ana' }; asked = []; answer = () => ({ rev: 1, rows: [] }); put(o); };
const row = (what, v) => ({ what, body: JSON.stringify(v) }), sent = () => asked.flatMap(m => m.put.map(p => p.what));

(async () => {
  begin({ 'ts-chess-finished': [{ when: 5 }], 'ts-learn-go': { at: 1, done: [0], rest: false }, 'ts-chess-prefs': { level: 'b' }, 'ts-me': { name: 'Ana' }, 'ts-light': 'x', 'ts-sound': { on: false }, 'ts-chess-reviews': {}, 'ts-chess-game': {}, 'ts-visitor': 'v' });
  await sync.now();
  ok(!asked.length, 'nothing is sent before these games belong to the account');
  await sync.join(me);
  ok(asked[0].rev === 0 && !asked[0].put.length, 'at first it only listens');
  ok(sent().sort().join() === 'chess-finished,chess-prefs,learn-go', 'then it sends games, lessons and settings, and nothing else');
  asked = []; await sync.now();
  ok(asked.length === 1 && !asked[0].put.length && asked[0].rev === 1 && !sync.waiting(), 'and nothing twice');
  put({ 'ts-chess-finished': [{ when: 5 }, { when: 9 }], 'ts-chess-prefs': { level: 'c' } });
  asked = []; const waited = sync.waiting(); await sync.now();
  ok(waited && JSON.stringify(asked[0].put) === JSON.stringify([{ what: 'chess-prefs', body: '{"level":"c"}' }, { what: 'chess-finished', body: { when: 9 } }]), 'later only what is new');

  answer = () => { put({ 'ts-chess-prefs': { level: 'here' }, 'ts-learn-go': { at: 2, done: [0, 1], rest: false } }); return { rev: 2, rows: [row('chess-prefs', '{"level":"there"}'), row('go-prefs', '{"level":"there"}'), row('learn-go', { at: 7, done: [0, 6], rest: false })] }; };
  await sync.now();
  ok(get('ts-chess-prefs').level === 'here' && get('ts-go-prefs').level === 'there', 'a setting changed here while it asked stays');
  ok(get('ts-learn-go').at === 2 && get('ts-learn-go').done.join() === '0,1,6' && sync.waiting(), 'so does your place in the lessons, and those done anywhere count');

  begin({ 'ts-bg-score': [2, 1], 'ts-chess-solved': ['1:1'], 'ts-go-finished': 'damaged', 'ts-cribbage-finished': Array.from({ length: 20 }, (_, i) => ({ when: 100 + i })) });
  answer = m => ({ rev: 4, rows: m.rev ? [] : [row('bg-score', '[10,5]'), row('chess-solved', ['2:2']), row('go-finished', { when: 3 }), row('cribbage-finished', { when: 110 }), row('cribbage-finished', { when: 500 }), row('cribbage-finished', { when: 'x' }), { what: 'visitor', body: '1' }, { what: 'bg-prefs', body: 'null' }] });
  await sync.join(me);
  ok(get('ts-bg-score').join() === '12,6' && asked[1].put.some(p => p.what === 'bg-score' && p.body === '[12,6]'), 'the score of this browser is added to the account’s, once');
  ok(get('ts-chess-solved').join() === '2:2,1:1' && get('ts-go-finished')[0].when === 3, 'solved moments are joined, and a damaged list is replaced');
  const c = get('ts-cribbage-finished').map(g => g.when);
  ok(c.length === 20 && c[0] === 101 && c[19] === 500 && new Set(c).size === 20 && !('ts-visitor' in S), 'the last twenty games, in order, and nothing unknown');

  begin({ 'ts-chess-finished': Array.from({ length: 10 }, (_, i) => ({ when: i + 1, x: 'y'.repeat(50000) })) });
  await sync.join(me);
  ok(asked.length > 3 && asked.every(m => JSON.stringify(m).length < 260000) && sent().length === 10, `a lot goes in pieces: ${asked.length}`);
  let forgot = true; answer = () => { const again = forgot; forgot = false; return again ? { again } : { rev: 1, rows: [] }; }; asked = [];
  await sync.now();
  ok(sent().length === 10, 'if the server has forgotten, it is given everything again');

  answer = () => { throw Object.assign(new Error('offline'), { code: 0 }); };
  put({ 'ts-go-prefs': { level: 'z' } });
  ok(await sync.now() === false && sync.failed && sync.waiting() && sync.joined(me), 'no connection: it waits');
  answer = () => { me = { id: 'bo' }; S['ts-sync'] = JSON.stringify({ id: 'bo', rev: 9, had: {}, sent: {} }); return { rev: 5, rows: [row('go-prefs', '"secret"')] }; };
  await sync.now();
  ok(get('ts-go-prefs').level === 'z' && get('ts-sync').rev === 9, 'an answer that comes after somebody else has signed in is left alone');

  begin({ 'ts-chess-finished': [{ when: 1 }], 'ts-name': 'Vera', 'mj-name': 'Vera', 'ts-chess-game': { a: 1 }, 'ts-last-game': 'go', 'ts-sound': 1 });
  S['ts-sync'] = JSON.stringify({ id: 'bo', rev: 3, had: {}, sent: {} });
  const before = JSON.stringify(Object.entries(S).sort());
  answer = m => ({ rev: 1, rows: m.rev ? [] : [row('chess-finished', { when: 8 })] });
  await sync.settle();
  ok(get('ts-chess-finished')[0].when === 8 && !('ts-name' in S) && !('ts-chess-game' in S) && get('ts-last-game') === 'go' && !sent().length, 'somebody else’s games are put aside and not sent');
  sync.left();
  ok(JSON.stringify(Object.entries(S).sort()) === before, 'and come back exactly as they were');
  await sync.settle(); sync.forget();
  ok(JSON.stringify(Object.entries(S).sort()) === before, 'also when the account is deleted');
  begin({ 'ts-chess-finished': [{ when: 1 }], 'ts-light': 1 });
  await sync.settle(); ok(sent().join() === 'chess-finished', 'games that belong to no account go to whoever signs in'); sync.left();
  ok('ts-chess-finished' in S && sync.joined(me), 'signing out leaves your own games');
  sync.left(true);
  ok(Object.keys(S).join() === 'ts-light', 'or clears them');

  begin({ 'ts-chess-finished': Array.from({ length: 20 }, (_, i) => ({ when: i + 1 })), 'ts-learn-go': { at: 2, done: [0, 1], rest: false }, 'ts-learn-durak': { at: 3, done: [], rest: false }, 'ts-learn-hanafuda': { at: 0, done: [], rest: false }, 'ts-played': [{ when: 1, game: 'mahjong' }, { when: 2, game: 'chess' }] });
  const held = Object.fromEntries(sync.holds({ chess: 34, mahjong: 11, hanafuda: 6, cribbage: 'x' }).map(g => [g.game, g]));
  ok(held.chess.finished === 35 && held.chess.review === 20 && held.mahjong.finished === 12 && held.hanafuda.finished === 6, 'every game you finished is on your page, on any device, with those not sent yet');
  ok(held.go.lessons === 2 && held.go.of === 16 && held.durak.at === 3 && !held.durak.lessons && !held.cribbage && !held.backgammon, 'and lessons done or on the way, but nothing you have only looked at');
  ok(sync.holds({ chess: 4 }).find(g => g.game === 'chess').finished === 20, 'games kept from before they were counted count too');
  const many = f => (require('fs').readFileSync(`${__dirname}/../${f}/js/lessons.js`, 'utf8').match(/^ *\{ title:.*steps: \[/gm) || []).length;
  ok(['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak'].every(f => { S = {}; put({ [`ts-learn-${f}`]: { at: 1, done: [0], rest: false } }); return sync.holds()[0].of === many(f); }), 'the number of lessons in each game is right');
  console.log(bad ? `${bad} FAILED` : 'ALL TESTS PASSED');
})();
