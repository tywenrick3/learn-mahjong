// The lessons say true things about the cards they show.
// Run from the project folder:  node cribbage/test/lessons.test.js
const C = require('../js/rules.js'), coach = require('../js/coach.js'), { LESSONS } = require('../js/lessons.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const card = t => 'A23456789TJQK'.indexOf(t[0]) + 13 * 'CDHS'.indexOf(t[1]), cards = t => t.split(' ').map(card);
const steps = LESSONS.flatMap(l => l.steps), at = title => steps.find(s => s.title === title);
const pickings = (l, n) => n ? l.flatMap((c, i) => pickings(l.slice(i + 1), n - 1).map(r => [c, ...r])) : [[]];
for (const s of steps) {
  assert(s.title && s.text, 'words');
  assert(s.board || (s.rows && s.rows.length), `${s.title}: something to look at`);
  for (const r of s.rows || []) assert((r.told || []).every(c => r.cards.includes(c)), `${s.title}: marks a card that is there`);
  if (s.options) assert(s.options[s.answer] && s.why && !s.task, `${s.title}: has an answer`);
  if (s.task) {
    const row = s.rows.find(r => r.tap), good = pickings(row.cards, s.pick).filter(s.goal);
    assert(good.length === 1, `${s.title}: exactly one answer, found ${good.length}`);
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
console.log(failures ? `${failures} FAILED` : `ok: ${steps.length} steps in ${LESSONS.length} lessons\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
