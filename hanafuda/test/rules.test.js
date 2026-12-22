// Run from the project folder:  node hanafuda/test/rules.test.js
const H = require('../js/rules.js'), coach = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
assert(H.BRIGHTS.length === 5 && H.ANIMALS.length === 9 && H.RIBBONS.length === 10 && H.PLAINS.length === 25, 'five brights, nine animals, ten ribbons, 24 plains and the cup');
const pays = (cards, n, msg) => assert(H.total(H.sets(cards)) === n, `${msg}: ${n}, got ${H.total(H.sets(cards))}`);
pays([], 0, 'nothing'); pays(H.BRIGHTS, 10, 'five brights'); pays(H.DRY, 8, 'four brights'); pays([...H.DRY.slice(1), H.RAIN], 7, 'rainy four'); pays(H.DRY.slice(1), 5, 'three brights'); pays([H.RAIN, ...H.DRY.slice(2)], 0, 'the rain man does not make three');
pays([H.MOON, H.CUP], 5, 'moon viewing'); pays([H.CURTAIN, H.CUP], 5, 'flower viewing'); pays([H.MOON, H.CURTAIN, H.CUP], 10, 'both'); pays(H.TRIO, 5, 'boar, deer, butterflies'); pays(H.POEMS, 5, 'poems'); pays(H.BLUES, 5, 'blues');
pays(H.RIBBONS.filter(c => !H.BLUES.includes(c)).slice(1, 6), 1, 'five ribbons'); pays(H.ANIMALS.filter(c => !H.TRIO.includes(c)).slice(0, 5), 1, 'five animals'); pays(H.PLAINS.slice(0, 9), 0, 'nine plains'); pays(H.PLAINS.slice(0, 11), 2, 'eleven plains'); pays([...H.PLAINS.slice(0, 9), H.CUP], 1, 'the cup is a plain too');

const r = { games: 0, strong: 0, ties: 0, rounds: 0, none: 0, koi: 0, points: 0 }, until = Date.now() + 16000;
while (Date.now() < until && r.games < 1500) {
  const s = H.start(Math.random);
  let acts = 0;
  while (s.phase !== 'over') {
    const seat = H.waiting(s)[0], v = H.view(s, seat), was = s.phase, scores = [...s.scores];
    assert(H.check(v), 'the view is well shaped');
    assert(!('deck' in v) && (['round', 'over'].includes(s.phase) || v.hands[1 - seat].every(c => c === null)), 'the deck and the other hand are hidden');
    const all = [...s.hands[0], ...s.hands[1], ...s.field, ...s.deck, ...s.taken[0], ...s.taken[1]];
    assert(all.length === 48 && new Set(all).size === 48, 'all 48 cards are somewhere');
    if (was === 'play') assert(!H.act(s, 1 - seat, { type: 'play', card: s.hands[1 - seat][0] }, () => {}), 'only the player whose turn it is may play');
    const a = coach.choose(v, seat === 0);
    if (a.type === 'koi') r.koi++;
    assert(H.act(s, seat, a, () => {}), `the coach plays legally (${JSON.stringify(a)})`);
    if (was !== s.phase && s.result && ['round', 'over'].includes(s.phase) && was !== 'round') {
      const { seat: w, base, high, dared, points } = s.result;
      r.rounds++; if (w === null) r.none++; else { r.points += points; assert(points === base * (high ? 2 : 1) * (dared ? 2 : 1) && s.scores[w] === scores[w] + points && base > 0, 'the round is paid'); }
    }
    for (const m of new Set(s.field.map(H.month))) assert(s.field.filter(c => H.month(c) === m).length < 4, 'four of a month never stay on the table');
    if (++acts > 900) { assert(false, 'the game ends'); break; }
  }
  assert(s.round === H.ROUNDS, 'six rounds'); r.games++;
  if (s.winner === 0) r.strong++; if (s.winner === null) r.ties++;
}
const share = r.strong / (r.games - r.ties);
assert(share > .55, 'the strong computer beats the relaxed one');

// what stopping pays: doubled from 7 points, and again if the other side said koi-koi
{
  const s = H.start(Math.random);
  let told = 0;
  for (let i = 0; i < 400 && told < 40; i++) {
    const t = H.start(Math.random), all = [...Array(48).keys()].sort(() => Math.random() - .5).slice(0, 18);
    t.taken = [all, []]; t.koi = [0, i % 2];
    const p = H.payout(t, 0), base = H.total(H.sets(all));
    if (!base) continue;
    told++;
    assert(p.points === base * (base >= 7 ? 2 : 1) * (i % 2 ? 2 : 1), 'the promised points include every doubling');
    assert(H.payout(H.view(t, 0), 0).points === p.points, 'and the player can be told the same number');
  }
  assert(told > 5 && H.payout(s, null).points === 0, 'nobody scoring pays nothing');
}
console.log(`${r.games} games; strong beats relaxed ${(share * 100).toFixed(0)}%; ${(r.none / r.rounds * 100).toFixed(0)}% of rounds end with nobody scoring; ${(r.points / (r.rounds - r.none)).toFixed(1)} points for a win; ${(r.koi / r.rounds).toFixed(2)} koi-koi a round`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
