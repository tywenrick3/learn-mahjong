// Works out how often each side wins from every score, by dealing many hands and
// then reckoning back from 121. Run from the project folder (about ten seconds):
//   node cribbage/test/make-win-table.js > cribbage/js/win-table.js
const T = require('../js/think.js'), GOAL = 121, DEALS = Number(process.argv[2]) || 60000, random = T.generator(20261222);

T.ready();

// one deal: the points in the order they come, as [seat, points]. Seat 1 deals
const lines = [], deck = Array.from({ length: 52 }, (_, i) => i);
for (let d = 0; d < DEALS; d++) {
  T.mix(deck, 13, random);
  const six = [deck.slice(0, 6), deck.slice(6, 12)], cut = deck[12], thrown = [];
  const keep = six.map((h, seat) => { const w = T.throwing(h, seat === 1), t = T.TWO[w.indexOf(Math.max(...w))]; thrown.push(h[t[0]], h[t[1]]); return t.slice(2).map(i => h[i]); });
  const line = cut % 13 === 10 ? [[1, 2]] : [], t = { hands: keep.map(h => [...h]), pile: [], n: 0, turn: 0, last: null, out: new Int8Array(13), scores: [0, 0] };
  t.out[cut % 13]++;
  for (let end = null, was = [0, 0]; end === null;) {
    end = T.put(t, T.quick(t, t.turn, random));
    for (const s of [0, 1]) if (t.scores[s] > was[s]) line.push([s, t.scores[s] - was[s]]);
    was = [...t.scores];
  }
  line.push([0, T.hand(keep[0], cut)], [1, T.hand(keep[1], cut)], [1, T.hand(thrown, cut, true)]);
  lines.push(Int8Array.from(line.filter(([, n]) => n).flatMap(([s, n]) => [s ? -n : n])));
}
// win[a][b]: the player who does not deal has a, the dealer b
const win = new Float64Array(GOAL * GOAL).fill(.5);
for (let total = 2 * (GOAL - 1); total >= 0; total--) for (let a = Math.max(0, total - GOAL + 1); a <= Math.min(GOAL - 1, total); a++) {
  const b = total - a;
  // near the end the exact deal matters more, so every deal is used there and fewer further back
  const step = Math.max(a, b) > 85 ? 1 : 4;
  let sum = 0, used = 0;
  for (let i = 0; i < lines.length; i += step) {
    const l = lines[i];
    let x = a, y = b, end = -1;
    for (let k = 0; k < l.length; k++) { if (l[k] > 0) { x += l[k]; if (x >= GOAL) { end = 1; break; } } else { y -= l[k]; if (y >= GOAL) { end = 0; break; } } }
    sum += end >= 0 ? end : 1 - win[y * GOAL + x]; used++;
  }
  win[a * GOAL + b] = sum / used;
}
const text = Array.from(win, w => { const n = Math.round(w * 4095); return T.CODE[n >> 6] + T.CODE[n & 63]; }).join('');
console.log(`// Made by test/make-win-table.js: how often the player who does not deal wins, for each\n// score of theirs and then of the dealer's. Two letters each, 0 to 4095.\nconst WIN_TABLE = '${text}';\nif (typeof module !== 'undefined') module.exports = WIN_TABLE;`);
console.error(`level at the start: ${(win[0] * 100).toFixed(1)}% without the deal; at 120 each ${(win[120 * GOAL + 120] * 100).toFixed(1)}%; 100 v 100 ${(win[100 * GOAL + 100] * 100).toFixed(1)}%; 60 v 80 ${(win[60 * GOAL + 80] * 100).toFixed(1)}%`);
