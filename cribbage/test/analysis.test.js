// Looking back at a finished game. Run from the project folder:  node cribbage/test/analysis.test.js
const C = require('../js/rules.js'), T = require('../js/think.js'), coach = require('../js/coach.js'), A = require('../js/analysis.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const random = T.generator(20261223), copy = x => JSON.parse(JSON.stringify(x));

// Play a game as the table does, keeping what each choice looked like at the time
function game(strong) {
  const s = C.start(random), seen = [];
  while (s.phase !== 'over') {
    const waiting = C.waiting(s), seat = waiting[Math.floor(random() * waiting.length)], v = C.view(s, seat);
    assert(v.log === undefined, 'nothing is told before the end');
    const a = strong === seat && v.phase !== 'show' ? T.rate(v, [20, 40], 60)[0].a : coach.choose(v, false, random);
    if (a.type !== 'ready') seen.push({ v, a });
    C.act(s, seat, a, () => {}, random);
  }
  return { s, seen };
}
const keep = (s, me) => { const v = copy(C.view(s, me)); return { when: 1, me, winner: v.winner, scores: v.scores, log: v.log }; };

let deals = 0, sums = { strong: 0, relaxed: 0 };
for (let k = 0; k < 24; k++) {
  const me = k % 2, { s, seen } = game(0), item = keep(s, me), steps = A.replay(item);
  assert(C.check(copy(C.view(s, 1))), 'a friend can be sent the finished game');
  assert(steps, `game ${k} plays back`);
  if (!steps) continue;
  deals += item.log.length;
  const chosen = steps.filter(x => x.a), key = v => JSON.stringify([v.me, v.hands[v.me], v.pile, v.earlier, v.scores, v.dealer, v.starter, v.gone, [...v.thrown].sort()]);
  assert(chosen.length === seen.length, 'every choice is there');
  const live = new Map(seen.map(x => [key(x.v), x.a]));
  assert(chosen.every(x => live.has(key(x.see)) && A.same(x.a, live.get(key(x.see)))), 'each choice is seen as it was at the table');
  assert(steps.every(x => x.v && x.v.me === me && (x.kind === 'throw' && x.seat === me || (x.chance >= 0 && x.chance <= 1))), 'a chance after every step');
  const last = steps[steps.length - 1];
  assert(last.chance === (item.winner === me ? 1 : 0) && last.v.scores.join() === s.scores.join(), 'it ends as it ended');
  assert(steps.filter(x => x.kind === 'play').every(x => x.v.pile[x.v.pile.length - 1].card === x.a.card), 'the card just played is on the table');
  // the side that may see nothing of the other's hand sees nothing here either
  assert(steps.every(x => x.v.phase === 'over' || x.v.phase === 'show' || x.v.hands[1 - me].every(c => c === null)), 'their cards stay hidden until they are shown');

  if (k < 8) {
    const list = steps.map(x => A.choice(x) ? A.weigh(x, x.a, T.rate(x.see, [60, 100], 150)) : null), sum = A.summary(steps, list, item);
    assert(list.every(t => !t || (t.cost >= 0 && t.before >= t.after)), 'a choice never costs less than nothing');
    assert(Math.abs(sum.cards + sum.play + A.opening(item) - (item.winner === me ? 1 : 0)) < 1e-9, 'cards and choices add up to the result');
    assert(sum.worst.length <= 6 && sum.worst.every(i => steps[i].seat === me && A.bad(list[i])), 'the worst are your own mistakes');
    sums.strong += (me === 0 ? sum.mine : sum.theirs).cost; sums.relaxed += (me === 0 ? sum.theirs : sum.mine).cost;
    assert(typeof A.headline(sum, item.winner === me, 'the computer') === 'string', 'a headline');
  }
}
assert(sums.strong * 2 < sums.relaxed, `Strong gives away less than Relaxed (${sums.strong.toFixed(2)} against ${sums.relaxed.toFixed(2)})`);

// A game that was changed, cut short or begun before games were kept is left out
const item = keep(game(null).s, 0), broken = f => { const x = copy(item); f(x); return A.replay(x); };
assert(A.replay(null) === null && A.replay({}) === null && broken(x => { delete x.log; }) === null, 'nothing to look back at');
assert(broken(x => { x.log.pop(); }) === null && broken(x => { x.winner = 1 - x.winner; }) === null, 'a game without its end');
assert(broken(x => { x.log[0].plays.reverse(); x.log[0].plays[0] = x.log[0].thrown[0][0]; }) === null, 'a card that was not there');
assert(broken(x => { x.log[0].hands[0][0] = 'x'; }) === null && broken(x => { x.log[0].hands[1] = x.log[0].hands[0]; }) === null, 'cards that are not cards');
{ const old = C.start(random); delete old.log; while (old.phase !== 'over') { const seat = C.waiting(old)[0]; C.act(old, seat, coach.choose(C.view(old, seat), false, random), () => {}, random); } assert(C.view(old, 0).log === undefined && C.check(C.view(old, 1)), 'a game begun before the update still ends'); }

console.log(`${deals} deals looked back at; Strong gave away ${sums.strong.toFixed(2)}, Relaxed ${sums.relaxed.toFixed(2)}`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
