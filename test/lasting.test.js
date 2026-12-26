// Two people going from game to game together (js/lasting.js): the score of the day, and that
// nobody is moved to another table before both have agreed, whatever crosses on the way.
// Run from the project folder:  node test/lasting.test.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const source = read('js/lasting.js'), A = 'aaaaaaaaaaaaaaaa', B = 'bbbbbbbbbbbbbbbb', KEYS = { [A]: 'Ana', [B]: 'Ben' };
let line = [], peers = [A, B], shared = {};
const settle = () => new Promise(done => setTimeout(done, 5));
const flush = async () => { while (line.length) { line.shift()(); await settle(); } };
const store = data => ({ getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; }, removeItem: k => { delete data[k]; } });

function browser(id, { game = 'chess', pressed = null } = {}) {
  const other = id === A ? B : A, tab = {}, me = { id, tab, went: null, kept: [], dialogs: [], clicks: null, draws: 0 };
  const el = () => { const on = {}; return { classList: { add() {} }, setAttribute() {}, append() {}, remove() {}, showModal() { me.dialogs.push(this); }, addEventListener: (k, f) => { on[k] = f; }, querySelectorAll: () => [], querySelector: () => ({}), pick(v) { this.returnValue = v; on.close(); }, close() { this.pick(''); } }; };
  const body = { append() {} };
  const world = {
    location: { pathname: `/${game}/`, replace: u => { me.went = u; } }, NET_ROOT: '/', localStorage: store(shared), sessionStorage: store(tab), pictures: { draw: p => `<svg>${p}</svg>` }, people: { ask: async () => ({ friends: [] }) },
    lake: { call() {}, calm: { matches: true } },
    document: { body, activeElement: body, createElement: el, querySelector: () => null, addEventListener: (k, f) => { me.clicks = f; } },
    net: { id, who: {}, pressed, get peers() { return peers; }, account: () => null, friends: () => '', handlers: { onWho() { me.draws++; } }, sent: async () => {}, leave() { me.left = true; }, keep: (k, v) => me.kept.push([k, v]),
      send(to, data) { const d = JSON.parse(JSON.stringify(data)); line.push(() => { if (to === other && !me.other.left) me.other.hear(id, d); }); } },
  };
  me.l = new Function(...Object.keys(world), `${source}\nreturn lasting;`)(...Object.values(world));
  me.hear = (from, m) => me.l.hear(from, m);
  me.press = what => me.clicks({ target: { closest: () => ({ dataset: { lasting: what } }) } });
  me.ask = g => { me.press('pick'); me.dialogs[me.dialogs.length - 1].pick(g); };
  me.now = (over, won = null) => me.l.update({ cid: other, name: KEYS[other], mine: KEYS[id], key: 'k-table', over, won });
  return me;
}
const pair = (o = {}) => { line = []; peers = [A, B]; shared = {}; const a = browser(A, o), b = browser(B, o); a.other = b; b.other = a; for (const x of [a, b]) x.now(false); return [a, b]; };
const finish = ([a, b], won = true) => { a.now(true, won); b.now(true, won === null ? null : !won); };
const room = me => (me.went || '').split('room=')[1];

(async () => {
  // ---- the score ----
  let p = pair(), [a, b] = p;
  assert(a.l.score() === '' && a.l.line() === '' && a.l.button() === '', 'nothing to show before a game is over');
  finish(p); finish(p);
  assert(/1 to 0/.test(a.l.score()) && /0 to 1/.test(b.l.score()), 'a game counts once however often it is drawn, and each sees their own side first');
  for (const x of p) x.now(false);
  assert(a.l.line() === 'Today: you 1, Ben 0.' && a.l.button() === '', 'in the next game the score stays, and there is no way out half way');
  finish(p, false); for (const x of p) x.now(false); finish(p, null);
  assert(a.l.line() === 'Today: you 1, Ben 1.', 'a draw counts for nobody');
  const again = browser(A); again.other = b; again.now(true, true);
  assert(again.l.line() === 'Today: you 1, Ben 1.', 'after a reload the finished game is not counted twice');
  a.l.update({ cid: 'cccccccccccccccc', name: 'Cy', mine: 'Ana', key: 'k', over: true, won: true });
  assert(a.l.line() === '', 'somebody new at the table starts even, and did not play the game before');
  a.l.update(null);
  assert(!a.l.card() && !a.l.score() && !a.l.button(), 'nothing when you play alone');
  p = pair(); finish(p); shared['ts-today'] = shared['ts-today'].replace(/"at":\d+/g, '"at":1000');
  const next = browser(A); next.now(false);
  assert(next.l.line() === '', 'yesterday is over');
  shared['ts-today'] = 'broken'; const odd = browser(A); odd.now(false); odd.now(true, true);
  assert(/1 to 0/.test(odd.l.score()), 'and nonsense in storage does no harm');

  // ---- asking, and going ----
  p = [a, b] = pair(); finish(p);
  a.ask('cribbage');
  assert(/Asking Ben/.test(a.l.card().title) && !b.l.card(), 'the one who asks waits');
  await flush();
  assert(b.l.card().title === 'Ana would like to play cribbage next' && !a.went && !b.went, 'the other is asked, and nobody has moved');
  b.press('yes'); await flush();
  assert(/^\/cribbage\/\?room=[A-Z]{5}$/.test(a.went) && a.went === b.went, `both go to one table: ${a.went} ${b.went}`);
  assert([a, b].every(x => x.left && x.kept.some(([k, v]) => k === 'k-table' && v === null)), 'and have left the old one');
  const [ma, mb] = p.map(x => JSON.parse(x.tab['ts-pressed']));
  assert(ma.move.host === A && mb.move.host === A && ma.move.mine === 'Ana' && mb.move.mine === 'Ben', 'whoever asked runs it, and the names go along');
  const there = browser(B, { game: 'cribbage', pressed: mb });
  assert(there.l.arriving('QQQQQ') === null, 'another link does not seat you');
  const at = there.l.arriving(room(b));
  assert(at && at.name === 'Ben' && at.host === A && there.l.coming === 'Ana' && there.l.arriving(room(b)) === null, 'the new page knows who you came with, once');
  there.now(false);
  assert(there.l.coming === '' && there.l.line() === 'Today: you 0, Ana 1.', 'and the score has come along');

  // ---- not now, and changing your mind ----
  p = [a, b] = pair(); finish(p); a.ask('go'); await flush(); b.press('no'); await flush();
  assert(a.l.card().title === 'Not Go just now' && a.l.card().buttons === null && !b.l.card() && a.l.button(), 'not now leaves both where they were');
  a.ask('durak'); await flush(); a.press('pick'); await flush();
  assert(!b.l.card() && !a.l.card(), 'looking for something else takes the question back');
  p = [a, b] = pair(); finish(p); a.ask('go'); await flush(); a.press('pick'); b.press('yes'); await flush();
  assert(!a.went && !b.went && !b.l.card(), 'a yes that crosses with that moves nobody');
  p = [a, b] = pair(); finish(p); a.ask('go'); await flush(); for (const x of p) x.now(false); await flush();
  assert(!a.l.card() && !b.l.card(), 'the question is gone once you play this game again');
  finish(p); assert(!a.l.card() && !b.l.card(), 'and does not come back at the end of it');
  p = [a, b] = pair(); a.now(true, true); a.ask('go'); await flush(); assert(!b.l.card(), 'you are not asked while your game still finishes'); b.now(true, false);
  assert(/play Go next/.test(b.l.card().title), 'but right after');

  // ---- both at once ----
  p = [a, b] = pair(); finish(p); a.ask('go'); b.ask('durak'); await flush();
  assert([a, b].filter(x => /would like/.test(x.l.card().title)).length === 1 && [a, b].filter(x => /Asking/.test(x.l.card().title)).length === 1, 'when both ask at once, one of the two is asked');
  p = [a, b] = pair(); finish(p); a.ask('go'); b.ask('go'); await flush();
  assert(a.went && a.went === b.went, 'when both ask for the same game they simply go');

  // ---- one of the two reloads while something is being asked ----
  for (const back of ['asked', 'asker']) {
    p = [a, b] = pair(); finish(p); a.ask('go'); await flush();
    const who = back === 'asked' ? b : a, same = who === b ? a : b, fresh = browser(who === b ? B : A);
    fresh.other = same; same.other = fresh; fresh.now(true, null); await flush();
    if (back === 'asked') { assert(/would like/.test((fresh.l.card() || {}).title), 'the question is asked again after a reload'); fresh.press('yes'); await flush(); assert(a.went && a.went === fresh.went, 'and can still be answered'); }
    else assert(!b.l.card() && !fresh.l.card() && b.l.button(), 'a question its asker has forgotten goes away');
  }

  // ---- gone, and things nobody should send ----
  p = [a, b] = pair(); finish(p); peers = [A];
  assert(a.l.button() === '', 'nobody to ask when they are away');
  p = [a, b] = pair(); finish(p);
  for (const m of [{ do: 'ask', game: 'constructor', room: 'ABCDE' }, { do: 'ask', game: 'chess', room: 'ABCDE' }, { do: 'ask', game: '../you', room: 'ABCDE' }, { do: 'ask', game: 'go', room: 'ABC/E' }, { do: 'go', room: 'ABCDE' }, { do: 'ask', game: 'go' }]) b.hear(A, m);
  b.hear('cccccccccccccccc', { do: 'ask', game: 'go', room: 'ABCDE' });
  await flush();
  assert(!b.l.card() && !b.went, 'odd messages, or those of somebody else, do nothing');
  b.l.update({ cid: A, name: '<img>', mine: 'Ben', key: 'k', over: true, won: true }); b.hear(A, { do: 'ask', game: 'go', room: 'ABCDE' });
  assert(!/<img>/.test(b.l.card().title + b.l.score()), 'a name is only words');

  // ---- every game takes part ----
  for (const g of ['mahjong', 'backgammon', 'cribbage', 'hanafuda', 'go', 'chess', 'durak']) {
    const page = read(`${g}/index.html`), i = f => page.indexOf(`js/${f}"`);
    assert(i('lasting.js') > i('net.js') && i('net.js') > 0 && i('lasting.js') < Math.max(i('shell.js'), i('lobby.js'), i('friends.js')), `${g} loads it in time`);
  }
  for (const f of ['js/shell.js', 'js/lobby.js', 'backgammon/js/friends.js']) assert(/lasting\.arriving\(/.test(read(f)) && /lasting\.update\(/.test(read(f)), `${f} says how things stand and takes you in`);
  console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
  process.exit(failures ? 1 : 0);
})().catch(err => { console.log('FAIL:', err); process.exit(1); });
