// The computer players at full riichi.  node mahjong/test/players.test.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', '..');
let queue = [];
global.setTimeout = fn => { queue.push(fn); };
eval(['js/tiles.js', 'js/hand.js', 'js/game.js', 'mahjong/js/think.js', 'mahjong/js/yaku.js', 'mahjong/js/riichi.js', 'mahjong/js/players.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n')
  + '\n;Object.assign(globalThis, { RiichiEngine, riichiRules, players });');
let failures = 0, seed = 23;
const assert = (ok, what) => { if (!ok) { failures++; if (failures < 15) console.log('FAIL:', what); } };
Math.random = () => (seed = seed * 48271 % 2147483647) / 2147483647;

const real = players, count = { turns: 0, claims: 0, chi: 0, pon: 0, riichi: 0, rounds: 0, wins: 0 };
// The same table, with everything this seat can't see dealt again. The choice must not change
function hiddenAgain(e, i) {
  const c = JSON.parse(JSON.stringify(e)), pool = [...c.wall, ...c.dead.draws, ...c.dead.signs.slice(c.dead.shown), ...c.dead.under, ...c.dead.rest];
  c.players.forEach((p, q) => { if (q !== i) pool.push(...p.hand); });
  for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
  const take = l => l.map(() => pool.pop());
  const t = new RiichiEngine({ seats: e.seats.map(s => ({ ...s, human: true })), red: e.red });
  queue = queue.slice(0, queue.length);
  c.wall = take(c.wall); c.dead.draws = take(c.dead.draws); c.dead.under = take(c.dead.under); c.dead.rest = take(c.dead.rest);
  c.dead.signs = [...c.dead.signs.slice(0, c.dead.shown), ...take(c.dead.signs.slice(c.dead.shown))];
  c.players.forEach((p, q) => { if (q !== i) p.hand = take(p.hand); });
  t.bringBack(c);
  return t;
}
riichiRules.mind = {
  turn(e, i) {
    const a = real.turn(e, i), may = e.options(i);
    count.turns++;
    if (a.riichi) count.riichi++;
    assert(a === 'tsumo' ? may.tsumo : a.type === 'kan' ? may.kan.includes(a.tile) : e.players[i].hand.includes(a.tile) && !may.barred.includes(a.tile) && (!a.riichi || may.riichi.includes(a.tile)), `a move the rules allow: ${JSON.stringify(a)}`);
    if (count.turns % 40 === 0) { const keep = queue; queue = []; const b = real.turn(hiddenAgain(e, i), i); queue = keep; assert(JSON.stringify(a) === JSON.stringify(b), `it can't see hidden tiles: ${JSON.stringify(a)} ${JSON.stringify(b)}`); }
    return a;
  },
  claim(e, i) {
    const a = real.claim(e, i), o = e.claim.offers[i], type = a.type || a;
    count.claims++;
    if (type in count) count[type]++;
    assert(type === 'pass' || (type === 'chi' ? o.chi.some(l => l.join() === a.tiles.join()) : o[type]), `an answer the rules allow: ${JSON.stringify(a)}`);
    assert(!o.ron || type === 'ron', 'they take a win');
    return a;
  },
};
for (let g = 0; g < 8; g++) {
  const e = new RiichiEngine({ seats: ['Even', 'Mei', 'Kenji', 'Hana'].map(name => ({ name, human: false })), red: g % 2 === 0 });
  for (let n = 0; n < 60; n++) {
    for (let k = 0; queue.length && k < 3000; k++) queue.shift()();
    assert(e.roundOver, 'they finish the round');
    count.rounds++;
    if (e.winners.length) count.wins++;
    if (e.gameOver || !e.roundOver) break;
    e.dealOn();
  }
  assert(e.gameOver, 'and the game');
}
console.log(JSON.stringify(count));
assert(count.wins / count.rounds > .6 && count.riichi / count.rounds > .4 && count.chi > 5 && count.pon > 5, 'they win, declare riichi and call about as often as people do');
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
