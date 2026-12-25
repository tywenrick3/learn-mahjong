// The lessons say true things about the cards they show.
// Run from the project folder:  node hanafuda/test/lessons.test.js
const H = require('../js/rules.js'), { LESSONS } = require('../js/lessons.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const pickings = (l, n) => n ? l.flatMap((c, i) => pickings(l.slice(i + 1), n - 1).map(r => [c, ...r])) : [[]];
const steps = LESSONS.flatMap(l => l.steps);
for (const s of steps) {
  assert(s.title && s.text, 'words');
  assert(s.board || (s.rows && s.rows.length), `${s.title}: something to look at`);
  for (const r of s.rows || []) assert((r.told || []).every(c => r.cards.includes(c)), `${s.title}: marks a card that is there`);
  if (s.options) assert(s.options[s.answer] && s.why && !s.task, `${s.title}: has an answer`);
  const all = (s.rows || []).flatMap(r => r.cards);
  assert(new Set(all).size === all.length && all.every(c => c >= 0 && c < 48), `${s.title}: real cards`);
  if (!s.task) continue;
  const row = s.rows.find(r => r.tap), all2 = pickings(row.cards, s.pick), good = all2.filter(s.goal);
  assert(good.length === (s.either || 1), `${s.title}: exactly ${s.either || 1} right, found ${good.length}`);
  for (const p of all2) if (!s.goal(p)) assert(typeof s.no === 'function' ? s.no(p) : s.no, `${s.title}: a miss gets an answer`);
}
const year = steps.find(s => s.year);
assert(year.year.length === 12 && year.year.every(Boolean) && year.rows[0].cards.every(c => H.month(c) === 0), 'the picture has a note for every month and starts at January');
assert(H.BRIGHTS.map(H.month).join() === '0,2,7,10,11', 'the brights are months 1, 3, 8, 11 and 12');
assert(H.BLUES.map(H.month).join() === '5,8,9' && H.TRIO.map(H.month).join() === '5,6,9', 'blue ribbons and the trio');
const shown = title => steps.find(s => s.title === title).rows.flatMap(r => r.cards);
assert(shown('Small sets').length === 7 && H.total(H.sets(shown('Small sets'))) === 3, 'seven ribbons are 3');
const six = shown('Seven doubles');
assert(H.total(H.sets(six)) === 6 && H.total(H.sets([...six, H.PLAINS.find(c => !six.includes(c))])) === 7, '6 points, and one more plain card makes 7');
assert(H.dealt(shown('A hand that wins at once')).kind === 'pairs' && H.dealt(shown('A hand that wins at once')).points === 6, 'the hand in the lesson is four pairs');
const [table, turned] = steps.find(s => s.title === 'Then turn one over').rows.map(r => r.cards.filter(c => c !== null).map(H.month));
assert(!table.includes(turned[0]), 'the card turned over matches nothing');
console.log(failures ? `${failures} FAILED` : `ok: ${steps.length} steps in ${LESSONS.length} lessons\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
