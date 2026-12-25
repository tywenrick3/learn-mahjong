// The lessons say true things about the cards they show.
// Run from the project folder:  node cribbage/test/lessons.test.js
const C = require('../js/rules.js'), coach = require('../js/coach.js'), { LESSONS } = require('../js/lessons.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const T = require('../js/think.js');
const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t.split(' ').map(card);
const steps = LESSONS.flatMap(l => l.steps), at = title => steps.find(s => s.title === title);
const pickings = (l, n) => n ? l.flatMap((c, i) => pickings(l.slice(i + 1), n - 1).map(r => [c, ...r])) : [[]];
const later = new Set(LESSONS.filter(l => l.later).flatMap(l => l.steps));
for (const s of steps) {
  assert(s.title && s.text, 'words');
  assert(s.board || (s.rows && s.rows.length), `${s.title}: something to look at`);
  for (const r of s.rows || []) assert((r.told || []).every(c => r.cards.includes(c)), `${s.title}: marks a card that is there`);
  if (s.options) assert(s.options[s.answer] && s.why && !s.task, `${s.title}: has an answer`);
  if (s.task) {
    const row = s.rows.find(r => r.tap), good = pickings(row.cards, s.pick).filter(s.goal);
    assert(good.length === 1 || (later.has(s) && good.length === 2 && row.cards.length > 2), `${s.title}: exactly one answer, found ${good.length}`);
    for (const p of pickings(row.cards, s.pick)) if (!s.goal(p) && typeof s.no === 'function') assert(!/undefined|NaN/.test(s.no(p)) && s.no(p).length > 15, `${s.title}: ${s.no(p)}`);
    assert(s.ok && s.no, `${s.title}: answers both ways`);
  }
  for (const r of s.rows || []) { const seen = r.cards.filter(c => c !== null); assert(new Set(seen).size === seen.length && seen.every(c => c >= 0 && c < 52), `${s.title}: real cards`); }
}
const by = (h, s, kind) => C.count(cards(h), card(s)).filter(i => i.kind === kind), n = l => C.total(l);
assert(by('5D TS JC QH', '3H', 'fifteen').length >= 3 && C.count(cards('TS JC QH'), card('5D')).filter(i => i.kind === 'fifteen').length === 3, 'three fifteens');
assert(n(C.count(cards('8C 8D 8S'), card('KH'))) === 6, 'three of a kind is 6');
const eights = C.count(cards('8C 8H 9S'), card('7D'));
assert(n(eights.filter(i => i.kind !== 'fifteen')) === 8, '7 8 8 9: runs and pair are 8');
assert(by('2C 6S 7D JH', 'KH', 'nobs').length === 1, 'nobs');
assert(by('4C 5D 6S 6H', 'KD', 'fifteen').length === 3 && n(by('4C 5D 6S 6H', 'KD', 'run')) === 6 && n(C.count(cards('4C 5D 6S 6H'), card('KD'))) === 14, 'the hand is worth 14');
assert(n(C.count(cards('4C 5D 6S'), card('6H'))) === 12, '12 before the starter');
const best = coach.throws(cards('4C 5D 6S 6H 9C KC'), true)[0].throw;
assert(cards('9C KC').every(c => best.includes(c)), 'the coach agrees with the throw');
assert(C.total(C.peg(cards('4H 6S 5D'))) === 5, '4 6 5 pegs 5');
assert(coach.cribWorth(card('5C'), card('5D'), 1) > 8.5, 'fives make a crib of about 9');
// ---- after the first games ----
const pack = Array.from({ length: 52 }, (_, i) => i), points = l => n(C.peg(l)), sums = l => l.reduce((a, c) => a + C.value(c), 0);
const scorers = (pile, seen = pile) => pack.filter(c => !seen.includes(c) && sums([...pile, c]) <= 31 && points([...pile, c])).length; // cards that would score next
assert(scorers(cards('8D')) === 7 && scorers(cards('4S')) === 3, 'an 8 lets 7 cards score, a 4 only 3');
assert(pack.filter(c => C.value(c) === 10).length === 16, 'sixteen cards worth ten');
// Playing cards: many deals finished from here. avoid: the answer is the worst card, not the best
const plays = { // what was thrown, the starter, the pile (theirs marked *), and who deals (1 is the other player)
  'Lead a small one': ['2C QD', 'TC', ''], 'Never lead a five': ['AC 9D', 'TC', ''], 'Lead from a pair': ['6C KD', 'TC', ''],
  'Keep away from five': ['6C JD', 'TD', '2C*', 0, 'avoid'], 'And from twenty-one': ['KH QC', 'JD', '4S JC*', 1, 'avoid'], 'Spring the trap': ['6C KD', 'TD', '3C 3D*'], 'Score, and be ready': ['KC QD', 'TD', '8C*', 0],
  'Do not wait': ['2C KD', 'QS', '9H*', 0], 'Give nothing away': ['7H AD', '2H', '3S AH*'],
};
for (const [title, [thrown, starter, pile, dealer = 1, avoid]] of Object.entries(plays)) {
  const s = at(title), hand = s.rows.find(r => r.tap).cards, table = pile.split(' ').filter(Boolean).map(t => ({ seat: t[2] ? 1 : 0, card: card(t) })), out = table.filter(p => p.seat === 1).length;
  assert(!table.length || s.rows[0].cards.join() === table.map(p => p.card).join(), `${title}: the same cards on the table`);
  const v = { phase: 'play', me: 0, dealer, scores: s.board ? [s.board[0][0], s.board[1][0]] : [40, 40], starter: card(starter), thrown: cards(thrown), earlier: [], pile: table, hands: [hand, Array(4 - out).fill(null)], gone: false };
  const rated = T.rate(v, undefined, 3000).map(r => ({ right: s.goal([r.a.card]), score: r.score })), right = rated.filter(r => r.right).map(r => r.score), wrong = rated.filter(r => !r.right).map(r => r.score);
  const gap = avoid ? Math.min(...wrong) - Math.max(...right) : Math.min(...right) - Math.max(...wrong);
  assert(gap > (s.board ? .1 : .009), `${title}: ${gap.toFixed(3)} of a game between right and wrong`);
}
// Throwing: every starter tried on the hand kept, with the crib's average
const pair = t => coach.cribWorth(...cards(t), 1);
assert(pair('TC KD') < 4.2 && pair('7C 8D') > 6.8 && pair('2C 3D') > 6.8 && coach.cribWorth(...cards('2C 3D'), 0) > 6.5, 'what those pairs bring a crib');
for (const [title, mine] of [['Your crib', true], ['The same six, their crib', false], ['Keep your best four', false]]) {
  const s = steps.filter(x => x.title === title).pop(), all = coach.throws(s.rows[0].cards, mine), best = all.find(t => s.goal(t.throw)), next = all.find(t => !s.goal(t.throw));
  assert(all[0] === best && best.worth - next.worth > 1, `${title}: ${(best.worth - next.worth).toFixed(2)} points better`);
}
assert(n(C.count(cards('5S 9C TH'), card('JD'))) === 7, 'a run and two fifteens: 7');
for (const [h, s, want] of [['4C 4D 5H 5S', '6C', 24], ['2C 3D TH TS', 'KC', 8], ['3C 4D 5H 5S', '5C', 17], ['3S AS 2D 9H', '2H', 12]]) assert(n(C.count(cards(h), card(s))) === want, `${h} with ${s}: ${want}`);
assert(by('4C 4D 5H 5S', '6C', 'fifteen').length === 4, 'four fifteens');
{ // the only four cards worth 4 whatever the starter is
  const six = at('Only what you need').rows[0].cards, least = keep => Math.min(...pack.filter(c => !six.includes(c)).map(c => n(C.count(keep, c))));
  for (const p of pickings(six, 2)) assert(least(six.filter(c => !p.includes(c))) >= 4 === at('Only what you need').goal(p), 'four sure points, or not');
}
{ const table = cards('3S AH'), hand = cards('AS 2D 9H'), next = c => scorers([...table, card(c)], [...table, ...hand, card('2H')]); assert(next('9H') === 5 && next('2D') === 12 && next('AS') === 18, 'how many cards would score on each'); }
{ // what a deal brings, from many of them
  let z = 5, deals = 1500; const random = () => (z = z * 48271 % 2147483647) / 2147483647, sum = [0, 0];
  for (let d = 0; d < deals; d++) { const g = C.start(random, 0);
    while (!(g.phase === 'show' && g.show.at === 2)) { const w = C.waiting(g)[0], v = C.view(g, w); C.act(g, w, g.phase === 'discard' ? { type: 'discard', cards: coach.throws(v.hands[w], w === 0)[0].throw } : g.phase === 'play' ? { type: 'play', card: coach.plays(v)[0].card } : { type: 'ready' }, () => {}, random); }
    sum[0] += g.scores[0]; sum[1] += g.scores[1]; }
  assert(Math.abs(sum[0] / deals - 16) < .7 && Math.abs(sum[1] / deals - 10) < .7, `a deal brings ${(sum[0] / deals).toFixed(1)} and ${(sum[1] / deals).toFixed(1)}`);
}
console.log(failures ? `${failures} FAILED` : `ok: ${steps.length} steps in ${LESSONS.length} lessons\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
