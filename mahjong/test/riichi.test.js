// The full riichi rules at the table.  node mahjong/test/riichi.test.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', '..');
let queue = [];
global.setTimeout = fn => { queue.push(fn); }; // timers wait in line, so a round plays out in one go
const run = () => { for (let n = 0; queue.length && n < 5000; n++) queue.shift()(); };
eval(['js/tiles.js', 'js/hand.js', 'js/game.js', 'mahjong/js/yaku.js', 'mahjong/js/riichi.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n')
  + '\n;Object.assign(globalThis, { RiichiEngine, riichiRules, yaku, START_SCORE, buildTileSet, sortHand, plain, isRedFive });');
let failures = 0, checks = 0;
const assert = (ok, what) => { checks++; if (!ok) { failures++; if (failures < 25) console.log('FAIL:', what); } };
const T = s => s.trim().split(/\s+/).flatMap(g => [...g.slice(1)].map(n => g[0] + n));
const table = (human, opts = {}) => new RiichiEngine({ seats: ['You', 'Mei', 'Kenji', 'Hana'].map(name => ({ name, human })), ...opts });
const total = e => e.scores.reduce((a, b) => a + b, 0) + 1000 * e.sticks;

// Is everything on the table as it should be?
function sound(e, where) {
  const seen = {}, add = t => { seen[t] = (seen[t] || 0) + 1; };
  const { draws, signs, under, rest } = e.dead;
  [...e.wall, ...draws, ...signs, ...under, ...rest].forEach(add);
  for (const p of e.players) { p.hand.forEach(add); p.discards.forEach(add); p.melds.forEach(m => m.tiles.forEach(add)); }
  if (e.roundOver && e.winners.length > 1) seen[e.winners[0].tile] -= e.winners.length - 1;
  const n = Object.values(seen).reduce((a, b) => a + b, 0);
  assert(n === 136 && Object.entries(seen).every(([t, k]) => k === (isRedFive(t) ? 1 : e.red && t[1] === '5' ? 3 : 4)), `all 136 tiles are there: ${n} ${where}`);
  assert(total(e) === 4 * START_SCORE, `the points add up: ${total(e)} ${where}`);
  assert(draws.length + signs.length + under.length + rest.length === 14 && e.dead.shown === 1 + (e.kans()), `14 tiles stay apart ${where}`);
  assert(RiichiEngine.usable(JSON.parse(JSON.stringify(e))), `it can be put away and brought back ${where}`);
}

// ---- thousands of rounds between players who try everything ----
// Two halves with their own luck, run side by side: this file starts the second itself
const PART = Number(process.argv[2] || 0), other = PART ? null : require('child_process').spawn(process.execPath, [__filename, '1'], { stdio: ['ignore', 'pipe', 'inherit'] });
let said = '';
if (other) other.stdout.on('data', d => { said += d; });
let seed = PART ? 47 : 11;
const random = () => (seed = seed * 48271 % 2147483647) / 2147483647, pick = l => l[Math.floor(random() * l.length)];
Math.random = random;
const tally = { rounds: 0, ron: 0, tsumo: 0, draw: 0, riichi: 0, two: 0, chi: 0, pon: 0, kan: 0, own: 0, robbed: 0, repeat: 0, games: 0 };
const greedy = (e, i, may) => { // throws what leaves the most ways to go on, which is slow but ends in wins
  const p = e.players[i], free = [...new Set(p.hand)].filter(t => !may.barred.includes(t)), least = bestPlain(p.hand);
  return free.find(t => plain(t) === least) || pick(free);
};
const bestPlain = hand => { const c = {}; hand.forEach(t => { c[plain(t)] = (c[plain(t)] || 0) + 1; }); const near = t => t[0] === 'w' || t[0] === 'd' ? 0 : [-2, -1, 1, 2].reduce((n, d) => n + (c[t[0] + (Number(t[1]) + d)] ? 3 - Math.abs(d) : 0), 0); return hand.map(plain).sort((a, b) => (c[a] * 4 + near(a)) - (c[b] * 4 + near(b)))[0]; };
function playRound(e, eager) {
  for (let step = 0; step < 400 && !e.roundOver; step++) {
    const at = `(round ${tally.rounds}, step ${step})`;
    if (e.phase === 'discard') {
      const i = e.current, p = e.players[i], may = e.options(i);
      assert(p.hand.length % 3 === 2, `the player to move has a tile to throw ${at}`);
      let action;
      if (may.tsumo) action = 'tsumo';
      else if (may.kan.length && random() < eager + 0.3) { action = { type: 'kan', tile: pick(may.kan) }; tally.own++; }
      else if (may.riichi.length && random() < 0.8) action = { type: 'discard', tile: pick(may.riichi), riichi: true };
      else action = { type: 'discard', tile: greedy(e, i, may) };
      for (const t of may.barred) assert(!e.act(i, { type: 'discard', tile: t }), `a barred tile can't be thrown ${at}`);
      if (!may.tsumo) assert(!e.act(i, 'tsumo'), `no win without a pattern ${at}`);
      assert(e.act(i, action) === true, `${JSON.stringify(action)} is allowed ${at}`);
    } else if (e.phase === 'claim') {
      const c = e.claim;
      for (const q of [0, 1, 2, 3].filter(x => c.offers[x])) {
        if (e.claim !== c || q in c.answers) continue;
        const o = c.offers[q];
        if (o.ron) assert(!e.furiten(e.players[q]) && e.worth(q, c.tile, c.from, Boolean(c.rob)), `a win is offered only with a pattern and when not furiten ${at}`);
        const a = o.ron && random() < 0.9 ? 'ron' : o.kan && random() < eager ? 'kan' : o.pon && random() < eager ? 'pon' : o.chi.length && random() < eager ? { type: 'chi', tiles: pick(o.chi) } : 'pass';
        const type = a.type || a;
        if (type in tally && type !== 'ron') tally[type]++;
        assert(e.act(q, a), `${JSON.stringify(a)} is accepted ${at}`);
      }
    }
    run();
    sound(e, at);
    if (step === 40) { // put away, brought back, and it goes on
      const s = JSON.parse(JSON.stringify(e));
      e.bringBack(s);
      assert(JSON.stringify(e) === JSON.stringify(s), `the same table comes back ${at}`);
    }
  }
  assert(e.roundOver, 'the round ended');
}
for (let g = 0; g < 80; g++) {
  const e = table(true, { winds: 1 + g % 2, red: g % 3 > 0 }), eager = [0, 0.15, 0.5, 1][g % 4];
  run();
  for (let r = 0; r < 60; r++) {
    playRound(e, eager);
    tally.rounds++;
    tally.riichi += e.players.filter(p => p.riichi).length;
    if (e.drawn) { tally.draw++; assert(Math.abs(e.drawn.near.length % 4) === 0 ? e.changes.every(x => x === 0) || e.last : e.changes.filter(x => x > 0).length >= 1, 'who was one away is paid'); }
    else {
      tally[e.winners[0].type]++;
      if (e.winners.length > 1) tally.two++;
      if (e.winners.some(w => w.yaku.some(y => y.id === 'rob'))) tally.robbed++;
      for (const w of e.winners) assert(w.yaku.length && w.points > 0, 'every win has a pattern and is paid');
    }
    const dealer = e.dealer, stays = e.drawn ? e.drawn.near.includes(dealer) : e.winners.some(w => w.idx === dealer);
    assert(e.next[0] === (stays ? dealer : (dealer + 1) % 4), 'the dealer stays after a win, or one away at the end');
    assert(e.next[2] === (stays || e.drawn ? e.repeats + 1 : 0), 'repeats count up, and start again when somebody else wins');
    if (e.next[2]) tally.repeat++;
    if (e.gameOver) { tally.games++; assert(e.sticks === 0 && e.roundNum >= e.rounds, 'a game lasts at least its rounds, and no bets are left over'); break; }
    for (let q = 0; q < 4; q++) e.act(q, 'next');
    run();
  }
  if (e.gameOver) { for (let q = 0; q < 4; q++) e.act(q, 'next'); run(); assert(e.roundNum === 1 && e.repeats === 0 && e.wind === 0 && e.scores.every(s => s === START_SCORE), 'then a new game starts from the beginning'); }
}
console.log(JSON.stringify(tally));
assert(['ron', 'tsumo', 'draw', 'riichi', 'chi', 'pon', 'kan', 'own', 'repeat', 'games'].every(k => tally[k] > 10), 'everything came up');

// The computer players finish games on their own, one timer at a time
{
  const e = table(false); let n = 0;
  while (!e.gameOver && n++ < 60) { run(); sound(e, 'computers only'); if (!e.roundOver) break; if (!e.gameOver) e.dealOn(); }
  assert(e.gameOver, `computer players finish a game (${n} rounds)`);
}

// ---- set tables ----
// Put these hands on the table, with the rest of the tiles behind them in the wall. seat: who is to move, holding `draw`
function set({ hands, seat = 0, draw = null, wall = '', dealer = 0, red = false, melds = {}, used = false, signs = '' }) {
  const e = table(true, { red });
  const pool = buildTileSet(), out = t => { const i = pool.indexOf(t); if (i < 0) throw new Error(`no ${t} left`); return pool.splice(i, 1)[0]; };
  if (red) for (const s of 'mps') pool[pool.indexOf(`${s}5`)] = `${s}0`;
  const mine = hands.map(h => h ? T(h).map(out) : null), next = T(wall || 'x').filter(t => t[0] !== 'x').map(out), d = draw && out(draw);
  const called = Object.fromEntries(Object.entries(melds).map(([i, l]) => [i, l.map(m => { const tiles = T(m).map(out); return { type: tiles.length > 3 ? 'kan' : tiles[0] === tiles[1] ? 'pon' : 'chi', tiles, from: 1, taken: 0, closed: false }; })]));
  const shown = signs ? T(signs).map(out) : [];
  const deal = n => pool.splice(0, n);
  // hands nobody asked about are made of odd tiles that wait for nothing
  const junk = () => { const h = []; for (let i = 0; h.length < 13 && i < pool.length;) { const t = pool[i]; if (!h.some(x => x[0] === t[0] && (x === t || (!'wd'.includes(t[0]) && Math.abs(x[1] - t[1]) < 3)))) h.push(...pool.splice(i, 1)); else i++; } while (h.length < 13) h.push(pool.splice(Math.floor(pool.length / 2) + h.length, 1)[0]); return h; };
  const all = mine.map(h => h || junk());
  shuffleBy(pool);
  e.dead = { draws: deal(4), signs: [...shown, ...deal(5 - shown.length)], under: deal(5), rest: [], shown: 1 };
  Object.assign(e, { dealer, next: null, wall: [...next, ...pool], untouched: !used, phase: 'discard', current: seat, drawnTile: d, claim: null });
  // all 136 stay on the table, though a set hand with calls holds fewer: the wall is simply longer
  e.players.forEach((p, i) => { p.hand = sortHand(all[i]); p.melds = called[i] || []; p.seatWind = ['E', 'S', 'W', 'N'][(i - dealer + 4) % 4]; });
  if (d) e.players[seat].hand.push(d);
  return e;
}
const shuffleBy = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } };
const throws = (e, tile, riichi) => { const ok = e.act(e.current, { type: 'discard', tile, riichi }); run(); return ok; };
const passAll = e => { while (e.phase === 'claim') { const q = [0, 1, 2, 3].find(x => e.claim.offers[x] && !(x in e.claim.answers)); e.act(q, 'pass'); } run(); };

{ // chi: only from the player before you, with a choice, and no swapping
  const e = set({ hands: [null, 'm34567 p19 s19 wESWN', null, null], draw: 'm5' });
  throws(e, 'm5');
  assert(e.claim && JSON.stringify(e.claim.offers[1].chi) === '[["m3","m4"],["m4","m6"],["m6","m7"]]', 'three ways to take a 5');
  assert(!e.act(1, { type: 'chi', tiles: ['m3', 'm7'] }) && e.act(1, { type: 'chi', tiles: ['m6', 'm7'] }), 'only a real sequence');
  assert(e.current === 1 && e.players[1].melds[0].tiles.join() === 'm5,m6,m7' && e.players[1].melds[0].taken === 0 && !e.players[0].discards.length, 'the tile moves into the set');
  assert(e.barred.join() === 'm5,m8' && !e.act(1, { type: 'discard', tile: 'm5' }) && e.act(1, { type: 'discard', tile: 'm3' }), 'not the same tile back, nor the other end');
  sound(e, 'after chi');
}
{ // pon comes before chi, and a win before both
  const e = set({ hands: [null, 'm34 p159 s159 wESWN dR', 'm55 p159 s159 wESWN', 'm34 p234567 s234 p99'], draw: 'm5' });
  throws(e, 'm5');
  assert(e.claim.offers[1].chi.length && e.claim.offers[2].pon && e.claim.offers[3].ron, 'three people want it');
  e.act(1, { type: 'chi', tiles: ['m3', 'm4'] });
  assert(e.phase === 'claim', 'chi waits for the others');
  e.act(2, 'pon');
  assert(e.phase === 'claim', 'pon waits for the win');
  e.act(3, 'pass'); run();
  assert(e.current === 2 && e.players[2].melds[0].type === 'pon' && e.players[3].missed, 'then pon goes first, and who let the win go must draw it');
}
{ // riichi: the bet, the sideways tile, the locked hand, a win within a turn, and hidden dora
  const e = set({ hands: ['m234 p345 s22678 m67', null, null, null], draw: 'dR', wall: 'wEEE wN', used: true });
  assert(e.options(0).riichi.join() === 'dR' && !e.act(0, { type: 'discard', tile: 'm2', riichi: true }), 'riichi only with a discard that leaves you one away');
  throws(e, 'dR', true);
  assert(e.scores[0] === START_SCORE - 1000 && e.sticks === 1 && e.players[0].turned === 0 && e.players[0].ippatsu, 'the bet is paid once nobody takes the tile');
  for (let i = 0; i < 3; i++) { throws(e, e.drawnTile); passAll(e); }
  assert(e.current === 0 && e.players[0].ippatsu, 'a full turn later the quick win is still there');
  assert(e.options(0).barred.length > 5 && !e.act(0, { type: 'discard', tile: 'm2' }), 'after riichi only the drawn tile can go');
  const drew = e.drawnTile; assert(throws(e, drew) && !e.players[0].ippatsu, 'and then the quick win is gone');
  sound(e, 'after riichi');
}
{ // won on the riichi tile: the bet isn't paid
  const e = set({ hands: ['m234 p345 s22678 m67', 'dRR p234567 s234 m99', null, null], draw: 'dR', used: true });
  throws(e, 'dR', true); e.act(1, 'ron'); run();
  assert(e.roundOver && e.players[0].riichi === 0 && e.sticks === 0 && e.winners[0].yaku[0].id === 'dR', 'no bet for a riichi that was won on');
  sound(e, 'won on the riichi tile');
}
{ // two winners on one discard: both are paid, the first after the discarder takes the bets
  const e = set({ hands: [null, 'm23 p234567 s234 p99', 'm23 p234567 s567 s99', null], draw: 'm4', used: true, dealer: 1 });
  e.sticks = 2; e.scores[3] -= 2000; e.repeats = 1;
  throws(e, 'm4'); assert(e.claim.offers[1].ron && e.claim.offers[2].ron, 'both can win');
  e.act(2, 'ron'); assert(!e.roundOver, 'the second waits for the first'); e.act(1, 'ron'); run();
  assert(e.winners.length === 2 && e.winners[0].sticks === 2 && e.winners[1].sticks === 0 && e.changes[0] === -e.winners[0].points - e.winners[1].points, 'two winners are both paid');
  assert(e.next.join() === '1,0,2', 'one of them is the dealer, who stays');
  sound(e, 'two winners');
}
{ // furiten, three ways
  const e = set({ hands: ['m23 p234567 s234 p99', null, null, null], draw: 'm4', seat: 1, used: true });
  e.players[0].thrown.push('m1');
  assert(e.furiten(e.players[0]), 'you threw one of your winning tiles');
  throws(e, 'm4'); assert(!e.claim || !e.claim.offers[0] || !e.claim.offers[0].ron, 'so you can’t win on another');
  const f = set({ hands: ['m23 p234567 s234 p99', null, null, null], draw: 'm4', seat: 1, used: true });
  throws(f, 'm4'); f.act(0, 'pass'); passAll(f);
  assert(f.furiten(f.players[0]) && !f.players[0].locked, 'you let one go');
  f.drawTile(0); f.players[0].hand.pop(); assert(!f.furiten(f.players[0]), 'until you draw again');
  const g = set({ hands: ['m23 p234567 s234 p99', null, null, null], draw: 'm4', seat: 1, used: true });
  g.players[0].riichi = 1; throws(g, 'm4'); g.act(0, 'pass'); passAll(g); g.drawTile(0); g.players[0].hand.pop();
  assert(g.furiten(g.players[0]), 'after riichi it lasts the round');
}
{ // no pattern: the hand is finished but can't win, which also makes it furiten
  const e = set({ hands: ['m23 p345 s22', null, null, null], melds: { 0: ['s789', 'p789'] }, draw: 'm1', seat: 3, used: true });
  throws(e, 'm1');
  assert(!(e.claim && e.claim.offers[0] && e.claim.offers[0].ron) && e.players[0].missed, 'a finished hand with no pattern can’t win');
  const f = set({ hands: ['m23 p345 s22', null, null, null], melds: { 0: ['s789', 'p789'] }, draw: 'm1', used: true });
  assert(f.options(0).noPattern && !f.options(0).tsumo && !f.act(0, 'tsumo'), 'nor on your own draw, and the table can say why');
}
{ // a closed kan: one more dora, a tile from the end, one fewer in the wall
  const e = set({ hands: ['m1111 p234567 s23 dR', null, null, null], draw: 'dG', used: true }), left = e.wallLeft();
  assert(e.options(0).kan.join() === 'm1' && e.act(0, { type: 'kan', tile: 'm1' }), 'four of your own'); run();
  assert(e.players[0].melds[0].closed && e.dora().length === 2 && e.wallLeft() === left - 1 && e.players[0].hand.length === 11 && e.current === 0 && e.phase === 'discard', 'it is laid down and a tile is drawn');
  sound(e, 'closed kan');
}
{ // adding to a pon can be robbed
  const e = set({ hands: ['m4 p234567 s234', null, null, null], melds: { 0: ['dRRR'] }, draw: 'dR', used: true });
  assert(e.options(0).kan.join() === 'dR', 'the fourth joins a pon');
  const f = set({ hands: ['p234567 s2345', null, 'm23 p234 s345678 p99', null], melds: { 0: ['m444'] }, draw: 'm4', dealer: 3, used: true });
  f.act(0, { type: 'kan', tile: 'm4' });
  assert(f.phase === 'claim' && f.claim.offers[2].ron && !f.claim.offers[2].pon && f.players[0].melds[0].type === 'pon', 'somebody waiting for it is asked first');
  f.act(2, 'ron'); run();
  assert(f.winners[0].yaku.some(y => y.id === 'rob') && f.dead.shown === 1 && f.changes[0] < 0, 'and robs it: no kan, no new dora');
  sound(f, 'robbed');
}
{ // a kan after riichi must leave the hand as it was
  const e = set({ hands: ['m111 p23 s22 p567 s567', null, null, null], draw: 'm1', used: true });
  e.players[0].riichi = 1;
  assert(e.options(0).kan.join() === 'm1', 'a triplet that is only ever a triplet');
  const f = set({ hands: ['m111 m23 s22 p567 s567', null, null, null], draw: 'm1', used: true });
  f.players[0].riichi = 1;
  assert(!f.options(0).kan.length, 'not one that might be part of a sequence');
}
{ // whoever feeds the third set of dragons pays for the limit hand
  const e = set({ hands: [null, 'dGG m23 p99 s1', null, null], melds: { 1: ['dRRR', 'dWWW'] }, draw: 'dG', dealer: 2, used: true, wall: '' });
  throws(e, 'dG'); e.act(1, 'pon'); run();
  assert(e.players[1].fed && e.players[1].fed.by === 0, 'they are remembered');
  e.players[1].hand = T('m234 p99'); e.drawnTile = 'm4'; e.barred = [];
  e.tsumo(1);
  assert(e.changes.join() === '-32000,32000,0,0', `and pay it all: ${e.changes}`);
}
{ // the wall runs out
  const e = set({ hands: ['m23 p234567 s234 p99', null, null, null], used: true, seat: 1, draw: 'wE' });
  e.wall = []; throws(e, 'wE'); passAll(e);
  assert(e.roundOver && e.drawn.near.includes(0), 'the round is a draw');
  assert(e.drawn.near.length !== 1 || e.changes.join() === '3000,-1000,-1000,-1000', 'and who was one away is paid 3,000');
}
{ // a picture of the table, and red fives
  const e = set({ hands: ['m0 m55 p234 s234 p99 wEE', null, null, null], draw: 'm4', seat: 3, red: true, signs: 'm4' });
  assert(e.dora().join() === 'm5' && e.view().dora.join() === 'm5' && e.view().rules === 'riichi', 'the tile after the sign is the dora');
  assert(JSON.stringify(e.chisOf(e.players[0], 'm6')) === '[]' && e.kansOf({ ...e.players[0], hand: T('m0 m555') }).join() === 'm5', 'a red five counts as a five');
  const v = JSON.stringify(e.view());
  assert(!v.includes('under') && !v.includes('"wall"') && !v.includes('draws'), 'the picture never holds the wall or the hidden dora');
}

const end = more => { console.log(failures || more ? `${failures} FAILED ${said}` : `ALL TESTS PASSED (${checks} checks)`); process.exit(failures || more ? 1 : 0); };
if (other) other.on('close', end); else end(0);
