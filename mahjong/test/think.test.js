// The sums behind mahjong's coach. Run from the project folder:  node mahjong/test/think.test.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..'), S = require('./table.js'), { T } = S;
globalThis.think = T;
eval(['tiles', 'hand', 'coach', 'game'].map(f => fs.readFileSync(path.join(root, `js/${f}.js`), 'utf8')).join('\n') + ';Object.assign(globalThis, { coach, allTileIds, bestDiscard, MahjongEngine, isWinningHand });');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const ids = allTileIds(), spell = c => ids.flatMap((t, i) => Array(c[i]).fill(t));

// Against the real files: how far a hand is, what the computer players throw, what a win scores
let looked = 0, slow = 0;
const watch = { discard(st, drawn) {
  const p = st.ps[0], h = spell(p.c), v = S.view(st), t0 = performance.now(), rated = T.rate(v);
  slow = Math.max(slow, performance.now() - t0); looked++;
  assert(coach.read(h).away === T.far(p.k, S.need(p)), `the same distance for ${h}`);
  if (drawn >= 0) { h.splice(h.indexOf(ids[drawn]), 1); h.push(ids[drawn]); }
  assert(bestDiscard(h) === ids[S.bot(p.c, drawn)], 'the computer players throw the same tile');
  assert(rated.length === new Set(h).size && rated.every((m, i) => p.c[m.t] && Number.isFinite(m.score) && m.win >= 0 && m.win <= 1 && m.danger.chance < 1 && (!i || m.score <= rated[i - 1].score)), 'every discard is rated, best first');
  return rated[0].t;
}, pon: S.coached.pon };
for (let g = 0; g < 250; g++) {
  const r = S.round(g, g % 4, watch);
  if (r.win === null) continue;
  const w = r.st.ps[r.win], hand = spell(w.c), e = Object.create(MahjongEngine.prototype);
  e.players = [{ hand, melds: w.melds.map(t => ({ tiles: [ids[t], ids[t], ids[t]] })), seatWind: ids[w.wind][1] }];
  assert(isWinningHand(hand) && e.scoreHand(0, r.type).reduce((a, y) => a + y.han, 0) === r.han, 'a win scores the same');
}

// Is it any good? The same deals, played by the coach and by a computer player
const N = 3000, sum = { coach: 0, plain: 0, win: 0, give: 0 };
for (let g = 0; g < N; g++) {
  const r = S.round(7e6 + g, g % 4, S.coached);
  sum.coach += S.pay(r, 0); sum.plain += S.pay(S.round(7e6 + g, g % 4, null), 0);
  sum.win += r.win === 0; sum.give += r.from === 0;
}
assert(sum.coach / N > 520 && sum.coach / N - sum.plain / N > 450, `the coach scores well (${(sum.coach / N).toFixed(0)} a round)`);
assert(sum.win / N > .39 && sum.give / N < .13, 'it wins often and gives little away');
console.log(`${looked} choices checked, slowest ${slow.toFixed(0)} ms. ${N} rounds: ${(sum.coach / N).toFixed(0)} points a round (a computer player ${(sum.plain / N).toFixed(0)}), wins ${(sum.win / N * 100).toFixed(0)}%, gives away ${(sum.give / N * 100).toFixed(0)}%`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
