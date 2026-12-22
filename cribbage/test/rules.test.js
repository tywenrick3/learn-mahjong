// Run from the project folder:  node cribbage/test/rules.test.js
const C = require('../js/rules.js'), coach = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t.split(' ').map(card);
const hand = (h, s, crib) => C.total(C.count(cards(h), card(s), crib)), peg = p => C.total(C.peg(cards(p)));

// counting, from well-known hands
for (const [h, s, n] of [['5C 5D 5H JS', '5S', 29], ['5C 5D 5H 5S', 'KD', 28], ['7C 8D 8H 9S', '9D', 20], ['4C 5D 5H 6S', '6D', 24], ['7C 7D 7H AS', '7S', 24], ['AC 2D 3H 4S', '5D', 7],
  ['2C 4D 6H 8S', 'TD', 0], ['2C 4C 6C 8C', 'TD', 4], ['2C 4C 6C 8C', 'TC', 5], ['KC QD 8H 2S', '6D', 0], ['TC JD QH KS', '5D', 13], ['3C 3D 3H 6S', '6D', 18], ['AC AD 2H 3S', '3D', 16]]) assert(hand(h, s) === n, `${h} + ${s} is ${n}, got ${hand(h, s)}`);
assert(hand('2C 4C 6C 8C', 'TD', true) === 0, 'four of a suit do not count in the crib');
assert(hand('2C 4C 6C 8C', 'TC', true) === 5, 'five of a suit do');
assert(hand('JC 2D 4H 8S', 'KC') === 1 && hand('KC 2D 4H 8S', 'JC') === 0, 'nobs is the jack in hand');
let best = 0;
const seen = new Set();
for (let i = 0; i < 40000; i++) { const s = new Set(); while (s.size < 5) s.add(Math.floor(Math.random() * 52)); const [a, ...h] = s, n = C.total(C.count(h, a)); seen.add(n); best = Math.max(best, n); }
assert(best <= 29 && ![19, 25, 26, 27].some(n => seen.has(n)), 'no hand is worth 19, 25, 26 or 27');

// playing in turn
for (const [p, n] of [['7C 8D', 2], ['7C 8D 9H', 3], ['7C 9D 8H', 3], ['4C 4D', 2], ['4C 4D 4H', 6], ['4C 4D 4H 4S', 12], ['5C TD', 2], ['TC TD 5H 6S', 2], ['4C 5D 6H', 5], ['4C 2D 3H 5S AC', 7], ['4C 4D 5H 6S', 3], ['KC', 0], ['TC JD', 0], ['3C 4D 3H 5S', 5]]) assert(peg(p) === n, `playing ${p} scores ${n}, got ${peg(p)}`);

// whole games, played by the coach: nothing illegal, nothing lost, nothing secret told
const results = { games: 0, strong: 0, hands: 0 }, until = Date.now() + 18000;
while (Date.now() < until && results.games < 1200) {
  const s = C.start(Math.random);
  let acts = 0;
  while (s.phase !== 'over') {
    const seat = C.waiting(s)[0], v = C.view(s, seat), before = [...s.scores], events = [], score = [0, 0];
    assert(C.check(v), 'the view is well shaped');
    if (s.phase === 'discard' || s.phase === 'play') {
      assert(v.hands[1 - seat].every(c => c === null) && v.crib.every(c => c === null), 'the other hand and the crib are hidden');
      assert(!('deck' in v) && !('kept' in v), 'the deck is hidden');
    }
    if (s.phase === 'show' && s.show.at < 2) assert(v.crib.every(c => c === null), 'the crib stays hidden until it is counted');
    assert(!C.act(s, 1 - seat, { type: 'play', card: s.hands[1 - seat][0] }, () => {}) || s.phase !== 'play', 'only the player whose turn it is may play');
    assert(C.act(s, seat, coach.choose(v, seat === 0), e => { events.push(e); if (e.points) score[e.seat] += e.points; }), 'the coach plays legally');
    if (s.phase !== 'over') assert([0, 1].every(i => s.scores[i] === before[i] + score[i]), 'every point is reported');
    if (events.some(e => e.type === 'show' && e.at === 0)) { results.hands++; assert(s.earlier.length === 8 || s.phase === 'over', 'all eight cards were played'); }
    if (++acts > 2000) { assert(false, 'the game ends'); break; }
  }
  assert(s.scores[s.winner] === 121 && s.scores[1 - s.winner] < 121, 'the winner has 121');
  results.games++;
  if (s.winner === 0) results.strong++;
}
const share = results.strong / results.games;
assert(share > .55, 'the strong computer beats the relaxed one');
console.log(`${results.games} games, ${(results.hands / results.games).toFixed(1)} deals each; strong beats relaxed ${(share * 100).toFixed(0)}% of the time`);

const lost = n => C.worth({ winner: 0, scores: [121, n] });
assert(lost(90) === 2 && lost(91) === 1 && C.worth({ winner: 1, scores: [40, 121] }) === 2, 'a skunk counts as two games');

// the coach's famous throws
const thrown = (h, dealer) => coach.throws(cards(h), dealer)[0].throw.map(c => 'A23456789TJQK'[C.rank(c)]).sort().join('');
assert(thrown('5C 5D TH JS QC 2D', true).includes('2'), 'keeps the fives and tens');
assert(thrown('7C 8D 8H 9S KC QD', false) === 'KQ', 'keeps 7 8 8 9');
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
