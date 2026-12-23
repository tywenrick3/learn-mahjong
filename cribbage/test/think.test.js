// The coach that weighs the score. Run from the project folder:  node cribbage/test/think.test.js
const C = require('../js/rules.js'), T = require('../js/think.js'), coach = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t.split(' ').filter(Boolean).map(card), random = T.generator(4242);
T.ready();

// The quick counts agree with the rules
const deck = Array.from({ length: 52 }, (_, i) => i);
for (let k = 0; k < 20000; k++) {
  T.mix(deck, 6, random);
  const h = deck.slice(0, 4), isCrib = k % 2 === 0;
  if (k % 5 === 0) for (let i = 1; i < 4; i++) h[i] = Math.floor(h[0] / 13) * 13 + h[i] % 13; // plenty of flushes
  if (new Set([...h, deck[4]]).size === 5) assert(T.hand(h, deck[4], isCrib) === C.total(C.count(h, deck[4], isCrib)), `counts ${h} with ${deck[4]}`);
}
for (let k = 0; k < 300; k++) {
  T.mix(deck, 6, random);
  const h = deck.slice(0, 6), quick = T.throwing(h, k % 2 === 0), slow = coach.throws(h, k % 2 === 0);
  T.TWO.forEach((t, i) => assert(Math.abs(quick[i] - slow.find(x => x.throw.includes(h[t[0]]) && x.throw.includes(h[t[1]])).worth) < 1e-6, 'throws are worth the same'));
}
// and so does a deal played out card by card
for (let k = 0; k < 1500; k++) {
  const s = C.start(random), names = [0, 1].map(i => s.hands[i].slice(0, 2));
  s.scores = [Math.floor(random() * 121), Math.floor(random() * 121)];
  names.forEach((c, i) => C.act(s, i, { type: 'discard', cards: c }, () => {}, random));
  if (s.phase === 'over') continue;
  const t = { hands: s.hands.map(h => [...h]), pile: [], n: 0, turn: s.turn, last: null, out: new Int8Array(13), scores: [...s.scores] };
  for (let end = null; end === null;) {
    const fits = t.hands[t.turn].filter(c => t.n + C.value(c) <= 31), c = fits[Math.floor(random() * fits.length)];
    assert(s.phase === 'play' && t.turn === s.turn && C.act(s, s.turn, { type: 'play', card: c }, () => {}, random), 'the same turn');
    end = T.put(t, t.hands[t.turn].indexOf(c));
    if (end === null) assert(t.scores.join() === s.scores.join(), 'the same score');
    else assert(end < 0 ? s.earlier.length === 8 : s.winner === end, 'the same ending');
    if (failures > 5) break;
  }
}

// The winning table
assert(T.wins(0, 0) > .42 && T.wins(0, 0) < .46, 'dealing first is a small advantage');
for (let a = 0; a < 116; a += 5) for (let b = 0; b < 116; b += 5) assert(T.wins(a + 5, b) > T.wins(a, b) - .01 && T.wins(a, b + 5) < T.wins(a, b) + .01, `more points never hurt (${a}, ${b})`);

// The score decides
const throwAt = (h, scores, dealer) => ({ me: 0, phase: 'discard', dealer, scores, hands: [cards(h), Array(6).fill(null)], pile: [], earlier: [], thrown: [], crib: [], starter: null, turn: 1 - dealer });
const playAt = (h, pile, scores, theirs, earlier = '') => ({ me: 0, phase: 'play', dealer: 0, turn: 0, scores, hands: [cards(h), Array(theirs).fill(null)], starter: card('KD'), thrown: cards('KH QH'), crib: [null, null, null, null], gone: false,
  pile: cards(pile).map((c, i, l) => ({ card: c, seat: (l.length - i) % 2 })), earlier: cards(earlier).map((c, i) => ({ card: c, seat: i % 2 })) });
const best = v => T.rate(v)[0];
assert(best(playAt('8C 2D 3S', '7D', [119, 60], 3)).a.card === card('8C') && best(playAt('8C 2D 3S', '7D', [119, 60], 3)).score === 1, 'takes the two points that win');
{ // two short with the other side sure to win on the count: the cards must win it now
  const l = T.rate(throwAt('5C 5D TH JS QC 2D', [60, 60], 0));
  assert(l.length === 15 && l[0].a.cards.includes(card('2D')), 'level: keeps the fives and tens');
  assert(l[0].now === 0 && l[0].lose === 0, 'nobody wins from 60 in one deal');
}

// Whole games: legal, repeatable, best first. Then: is it any good?
const r = { games: 0, won: 0, slow: 0, asked: 0, ms: 0 };
while (r.games < 120) {
  const s = C.start(random), me = r.games % 2;
  while (s.phase !== 'over') {
    const seat = C.waiting(s)[0], v = C.view(s, seat);
    let a;
    if (seat === me && s.phase !== 'show') {
      const t0 = performance.now(), rated = T.rate(v, [40, 80], 100), ms = performance.now() - t0; // fewer deals than in play, for more games
      r.ms += ms; r.asked++; r.slow = Math.max(r.slow, ms); a = rated[0].a;
      assert(rated.every((m, i) => m.score >= 0 && m.score <= 1 && m.now + m.lose <= 1.0001 && (!i || m.score <= rated[i - 1].score)), 'scores are chances, best first');
      if (r.asked % 60 === 0) assert(JSON.stringify(T.rate(JSON.parse(JSON.stringify(v)), [40, 80], 100)) === JSON.stringify(rated), 'the same table gets the same answer');
    } else a = coach.choose(v, false);
    assert(C.act(s, seat, a, () => {}, random), `a legal choice (${JSON.stringify(a)})`);
  }
  r.games++; r.won += s.winner === me ? 1 : 0;
}
assert(r.won / r.games > .55, `Strong beats Relaxed (${r.won} of ${r.games})`);
console.log(`${r.games} games, Strong beats Relaxed ${(r.won / r.games * 100).toFixed(0)}%; ${(r.ms / r.asked).toFixed(0)} ms a choice, ${r.slow.toFixed(0)} at most`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
