// The lessons on playing better give good advice.  node hanafuda/test/better-lessons.test.js
// Each position is filled in at random many times (worlds.js) and every choice is played out.
const H = require('../js/rules.js'), T = require('../js/think.js'), coach = require('../js/coach.js'), { LESSONS } = require('../js/lessons.js'), { judge } = require('./worlds.js');
let failures = 0, checks = 0;
const assert = (ok, what) => { checks++; if (!ok) { failures++; console.log('FAIL:', what); } };
const from = LESSONS.findIndex(l => l.later), steps = LESSONS.slice(from).flatMap(l => l.steps);
assert(from === 6 && LESSONS.length === 10 && LESSONS.slice(from).every(l => l.later), 'four lessons, after the first six');
const find = t => { const s = steps.find(x => x.title === t); if (!s) throw new Error(`no step "${t}"`); return s; };
const row = (s, label) => { const r = s.rows.find(x => x.label.startsWith(label)); return r ? r.cards : []; };
const total = l => H.total(H.sets(l)), gains = (l, c) => total([...l, c]) - total(l), right = s => s.rows.find(r => r.tap).cards.filter(c => s.goal([c]));
const kinds = (l, k) => l.filter(c => H.kind(c) === k).length;

// ---- which cards to take first ----
{
  // the first card of a round: what taking each one brings, against the other cards you could take
  const generator = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647, r = generator(4321), sum = {}, n = {};
  for (let g = 0; g < 500; g++) {
    const st = H.start(r, 0); if (st.phase !== 'play') continue;
    const v = H.view(st, 0), best = {};
    for (const m of T.rate(v, [80])) { const on = H.matches(v.field, m.a.card); if (on.length === 1 || on.length === 2) { const c = m.a.take ?? on[0]; best[c] = Math.max(best[c] ?? -99, m.points); } }
    const all = Object.values(best), mean = all.reduce((a, b) => a + b, 0) / all.length;
    if (all.length > 1) for (const c in best) { sum[c] = (sum[c] || 0) + best[c] - mean; n[c] = (n[c] || 0) + 1; }
  }
  const worth = c => sum[c] / n[c], three = [H.CUP, H.MOON, H.CURTAIN];
  assert(H.ALL.filter(c => !three.includes(c)).every(c => three.every(t => worth(t) > worth(c))), 'the cup, the moon and the curtain are the three best cards to take first');
  assert(worth(H.MOON) > Math.max(...[0, 44, 36].map(worth)) + .5, 'the moon beats the crane, the phoenix and the deer');
  const cup = find('Once you have the cup'), five = cup.rows[1].cards.filter(c => gains([H.CUP], c) === 5);
  assert(five.length === 2 && cup.goal(five), 'two cards bring 5 beside the cup');
  const animal = find('Which animal?'), hope = c => coach.hopes([c], []);
  assert(animal.rows[0].cards.every(c => c === 24 || hope(24) > hope(c)), 'the boar is worth more than the other animals');
  const s = find('Can it still be finished?'), list = judge({ hand: [38, 46, 18, 3], table: [36, 37, 13], mine: row(s, 'You have'), theirs: row(s, 'They have') }), take = c => list.find(m => m.a.take === c);
  assert(take(37).score > take(36).score + .008, 'the blue ribbon beats the deer');
}
// ---- what are they collecting? ----
{
  const s = find('Read their cards'), have = row(s, 'They have');
  assert(right(s).length === 1 && row(s, 'On the table').every(c => (gains(have, c) > 0) === s.goal([c])), 'only the poem ribbon scores for them');
  const b = find('Get in the way'), list = judge({ hand: row(b, 'Your hand'), table: row(b, 'On the table'), theirs: row(b, 'They have') });
  assert(b.goal([list[0].a.card]) && list[0].score > list[1].score + .015, 'taking the butterflies is clearly best');
  const h = find('What not to leave'), all = judge({ hand: row(h, 'Your hand'), table: row(h, 'On the table'), theirs: row(h, 'They have') });
  assert(h.goal([all[2].a.card]) && all[1].score > all[2].score + .015, 'the butterflies are clearly the worst card to leave');
  const a = find('After you take it'), they = row(a, 'They have'), left = H.ANIMALS.filter(c => ![...they, ...row(a, 'You have')].includes(c));
  assert(they.length === 4 && left.every(c => gains(they, c) === 1), 'a fifth animal brings 1');
}
// ---- counting the months ----
{
  const s = find('Four of everything'), seen = s.rows.flatMap(r => r.cards);
  assert(seen.every(c => H.month(c) === 5) && 4 - seen.length === s.answer && !seen.includes(20), 'one peony is hidden, and it is the butterflies');
  const f = find('A safe card to leave'), gone = row(f, 'Wisterias'), hand = row(f, 'Your hand'), list = judge({ hand, table: row(f, 'On the table'), theirs: row(f, 'They have'), gone, keep: [3] });
  assert(new Set([...gone, ...right(f)]).size === 4 && right(f).every(c => hand.includes(c)), 'every wisteria is taken or in your hand');
  assert(list.slice(0, 2).every(m => f.goal([m.a.card])) && list[1].score > list[2].score + .015, 'a wisteria is clearly safest');
  assert(hand.every(c => !H.matches(row(f, 'On the table'), c).length), 'nothing matches');
  assert([8, 44].every(c => gains(row(f, 'They have'), c) === 5), 'the curtain or the phoenix would finish three brights');
  const w = find('What can wait'), l2 = judge({ hand: row(w, 'Your hand'), table: row(w, 'On the table'), gone: row(w, 'Chrys'), keep: [8] });
  assert(w.goal([l2[0].a.card]) && l2[0].score > l2[1].score + .05, 'the curtain first');
}
// ---- koi-koi or stop? ----
const call = (title, o) => {
  const s = find(title), mine = row(s, 'You have'), theirs = row(s, 'They have'), list = judge({ phase: 'call', mine, theirs, ...o }, 32), says = s.options[s.answer] === 'Koi-koi' ? 'koi' : 'stop';
  assert(list[0].a.type === says && list[0].score > list[1].score + .03, `${title}: ${says}, ${list.map(m => `${m.a.type} ${m.score.toFixed(3)}`).join(' and ')}`);
  return { mine, theirs, stop: list.find(m => m.a.type === 'stop').points };
};
{
  const early = call('Plenty of turns left', { hand: 6, field: 8 }), late = call('The same set, later', { hand: 2, field: 8 });
  assert(early.mine.join() === late.mine.join() && total(early.mine) === 5 && gains(early.mine, 8) === 10 && gains(early.mine, 0) === 5, 'the same set, and what the curtain and the crane would add');
  assert(H.ALL.filter(c => !late.theirs.includes(c) && !late.mine.includes(c) && gains(late.theirs, c) === 5).join() === '1,20', 'they need the pine ribbon or the butterflies');
  const seven = call('Already at seven', { hand: 4 });
  assert(total(seven.mine) === 7 && seven.stop === 14 && kinds(seven.mine, 'r') === 6 && gains(seven.mine, 21) === 1, 'seven points, 14 when doubled');
  const dared = call('They said koi-koi', { hand: 4, koi: [0, 1] });
  assert(dared.stop === 10 && total(dared.theirs) === 5, 'doubled to 10');
  const last = call('Look at the score', { hand: 3, round: 6, scores: [10, 18] });
  assert(total(last.mine) === 5, 'five is not enough to catch up 8');
}
console.log(failures ? `${failures} FAILED` : `ok: ${checks} checks of ${steps.length} later steps\nALL TESTS PASSED`);
process.exit(failures ? 1 : 0);
