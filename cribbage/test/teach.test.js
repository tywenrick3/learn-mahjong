// The lesson a review points to after a mistake.  node cribbage/test/teach.test.js
const C = global.crib = require('../js/rules.js'), T = require('../js/think.js'), K = global.coach = require('../js/coach.js'), A = require('../js/analysis.js'), teach = require('../js/teach.js'), fs = require('fs'), path = require('path');
global.draw = { NAMES: ['Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King'] };
const talk = require('../js/talk.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok && failures++ < 15) console.log('FAIL:', msg); };
const titles = [...fs.readFileSync(path.join(__dirname, '../js/lessons.js'), 'utf8').matchAll(/^    \{ title: '([^']*)',(?: later: true,)?(?: begins:.*?)? steps/gm)].map(m => m[1]);
for (const [title, n] of Object.entries(teach.LESSONS)) assert(titles[n - 1] === title, `lesson ${n} is ${title}, not ${titles[n - 1]}`);

// Relaxed players make mistakes. Each lesson fits what happened
const random = T.generator(20261225), seen = {};
for (let k = 0; k < 14; k++) {
  const s = C.start(random);
  while (s.phase !== 'over') { const w = C.waiting(s), seat = w[Math.floor(random() * w.length)]; C.act(s, seat, K.choose(C.view(s, seat), false, random), () => {}, random); }
  const v = JSON.parse(JSON.stringify(C.view(s, 0)));
  for (const x of A.replay({ when: 1, me: 0, winner: v.winner, scores: v.scores, log: v.log })) {
    if (!A.choice(x)) continue;
    const rated = T.rate(x.see, [20, 40], 60), t = A.weigh(x, x.a, rated);
    if (!A.bad(t)) continue;
    const l = teach.lesson(x.see, t, rated, talk), n = C.sum(x.see.pile.map(p => C.value(p.card))), five = m => m.a.cards.some(c => C.rank(c) === 4), now = m => K.plays(x.see).find(p => p.card === m.a.card).now;
    seen[l] = (seen[l] || 0) + 1;
    assert(l === null || teach.LESSONS[l], `${l} is a lesson`);
    if (['Throwing to the crib', 'Which two to throw'].includes(l)) assert(x.kind === 'throw', `${l} is about throwing`);
    if (l === 'Throwing to the crib') assert(five(t.mine) && !five(t.best) && x.see.dealer === 1 - x.see.me, 'a five went into their crib');
    if (l === 'What to lead') assert(x.kind === 'play' && !n, 'a lead');
    if (l === 'Playing to 31') assert(now(t.best) > now(t.mine), 'there was something to score');
  }
}
assert(['Which two to throw', 'Playing to 31', 'What to lead', 'Traps', 'Playing to the score'].every(l => seen[l]), `each comes up: ${JSON.stringify(seen)}`);
// "Between 16 and 20" is only asked for when a card gets there
{ const c = (r, s = 0) => s * 13 + r, at = (hand, n) => talk.lookAt({ me: 0, pile: [{ card: c(9) }, { card: c(0) }].slice(0, n), hands: [hand, [null, null]] }, hand[0], hand);
  assert(!/16 and 20/.test(at([c(9, 1), c(10), c(11)], 2)), 'every card makes 21'); assert(/16 and 20/.test(at([c(7, 1), c(5)], 1)), 'eighteen is between them'); }
console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
