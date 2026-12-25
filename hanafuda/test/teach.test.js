// The lesson a review points to after a mistake.  node hanafuda/test/teach.test.js
const H = require('../js/rules.js'), T = require('../js/think.js'), C = require('../js/coach.js'), A = require('../js/analysis.js'), teach = require('../js/teach.js'), { LESSONS } = require('../js/lessons.js');
let failures = 0, seed = 20261225;
const assert = (ok, msg) => { if (!ok && failures++ < 15) console.log('FAIL:', msg); };
const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
for (const [title, n] of Object.entries(teach.LESSONS)) assert(LESSONS[n - 1] && LESSONS[n - 1].title === title, `lesson ${n} is ${title}`);

// Relaxed players make mistakes. Each lesson fits what happened
const seen = {}, until = Date.now() + 20000;
for (let k = 0; k < 24 && Date.now() < until; k++) {
  const s = H.start(random, undefined, { rounds: 6, viewing: k % 4 !== 0 });
  while (s.phase !== 'over') { const seat = H.waiting(s)[0]; H.act(s, seat, C.choose(H.view(s, seat), false, random), () => {}, random); }
  const v = JSON.parse(JSON.stringify(H.view(s, 0)));
  for (const x of A.replay({ when: 1, me: 0, winner: v.winner, scores: v.scores, viewing: v.viewing, log: v.log })) {
    if (!A.choice(x)) continue;
    const t = A.weigh(x.a, T.rate(x.see, [40, 80]));
    if (!A.bad(t)) continue;
    const l = teach.lesson(x.see, t.best.a, t.a);
    seen[l] = (seen[l] || 0) + 1;
    assert(l === null || l in teach.LESSONS, `${l} is a lesson`);
    assert((x.kind === 'call') === (l === 'Koi-koi or stop?'), `${l} after ${x.kind}`);
    if (l === 'Counting the months') { const [b, m] = [t.best.a, t.a].map(a => C.detail(x.see, a)); assert(!b.took.length && C.unseen(x.see, b.card) < C.unseen(x.see, m.card), 'the better card was safer to leave'); }
    if (l === 'Which cards to take first') assert(x.kind === 'pick' || C.detail(x.see, t.best.a).took.length, 'there was something to take');
  }
}
assert([...Object.keys(teach.LESSONS), 'null'].every(l => seen[l]), `each comes up: ${JSON.stringify(seen)}`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
