// Looking back at a finished game. Run from the project folder:  node hanafuda/test/analysis.test.js
const H = require('../js/rules.js'), T = require('../js/think.js'), coach = require('../js/coach.js'), A = require('../js/analysis.js'), N = require('../js/names.js'), K = require('../../js/gamecard.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const copy = x => JSON.parse(JSON.stringify(x));
let seed = 20261225;
const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;

// Play a game as the table does, keeping what each choice looked like at the time
function game({ rounds = 6, viewing = true, strong = null } = {}) {
  const s = H.start(random, undefined, { rounds, viewing }), seen = [];
  while (s.phase !== 'over') {
    const waiting = H.waiting(s), seat = waiting[Math.floor(random() * waiting.length)], v = H.view(s, seat);
    assert([0, 1].every(i => H.view(s, i).log === undefined), 'nothing is told before the end');
    const a = strong === seat && v.phase !== 'round' ? T.rate(v, [40, 100])[0].a : coach.choose(v, false, random);
    if (a.type !== 'ready') { seen.push({ v, a }); const n = s.log[s.log.length - 1].acts.length; H.act(s, 1 - seat, { type: 'koi' }, () => {}); H.act(s, seat, { type: 'play', card: 99 }, () => {}); assert(s.log[s.log.length - 1].acts.length === n, 'what is not allowed is not written down'); }
    H.act(s, seat, a, () => {}, random);
  }
  return { s, seen };
}
const keep = (s, me) => { const v = copy(H.view(s, me)); return { when: 1, me, winner: v.winner, scores: v.scores, viewing: v.viewing, log: v.log }; };

const kinds = {}, sums = { strong: 0, relaxed: 0 };
let judged = 0;
for (let k = 0; k < 60; k++) {
  const me = k % 2, { s, seen } = game({ rounds: H.LENGTHS[k % 3], viewing: k % 5 !== 0, strong: k < 8 ? 0 : null }), item = keep(s, me), steps = A.replay(item);
  assert(H.check(copy(H.view(s, 1))), 'a friend can be sent the finished game');
  assert(steps && A.replay(item, true), `game ${k} plays back`);
  if (!steps) continue;
  for (const x of steps) kinds[x.kind] = (kinds[x.kind] || 0) + 1;
  const chosen = steps.filter(x => x.a);
  assert(chosen.length === seen.length && chosen.every((x, i) => JSON.stringify(x.see) === JSON.stringify(seen[i].v) || x.kind === 'show'), 'each choice is seen exactly as it was at the table');
  assert(chosen.every((x, i) => x.kind === 'show' || A.same(x.a, { take: undefined, card: undefined, ...seen[i].a, ...(x.a.take === undefined && { take: undefined }) })), 'and it is the choice that was made');
  assert(chosen.every(x => x.see.hands[1 - x.seat].every(c => c === null) && x.see.me === x.seat && !('deck' in x.see) && !('log' in x.see)), 'nothing is judged on cards that player could not see');
  assert(steps.every(x => x.v && x.v.me === me && (['round', 'over'].includes(x.v.phase) || x.v.hands[1 - me].every(c => c === null))), 'their cards stay hidden until the round is over');
  const last = steps[steps.length - 1];
  assert(last.v.phase === 'over' && last.v.scores.join() === s.scores.join() && A.outlook(last, me) === A.result(item), 'it ends as it ended');
  assert(steps.filter(x => x.v.phase === 'round').length === s.rounds - 1, 'every round ends once');
  if (k >= 6) continue;
  judged++;
  assert(steps.every(x => { const c = A.outlook(x, me); return c >= 0 && c <= 1 && Math.abs(c + A.outlook(x, 1 - me) - 1) < 1e-6; }), 'your chance and theirs make one, but for rounding in chance()');
  const list = steps.map(x => A.choice(x) ? A.weigh(x.a, T.rate(x.see, [80, 160])) : null), sum = A.summary(steps, list, item);
  assert(list.every(t => !t || (t.mine && t.cost >= 0 && t.before >= t.after)), 'a choice never costs less than nothing');
  assert(Math.abs(sum.cards + sum.play + A.OPENING - A.result(item)) < 1e-9, 'cards and choices add up to the result');
  assert(sum.worst.length <= 6 && sum.worst.every(i => steps[i].seat === me && A.bad(list[i])), 'the worst are your own mistakes');
  assert(sum.calls.every(i => steps[i].seat === me && ['stop', 'koi'].includes(steps[i].a.type)), 'the times you had a set');
  sums.strong += (me === 0 ? sum.mine : sum.theirs).cost; sums.relaxed += (me === 0 ? sum.theirs : sum.mine).cost;
}
assert(['play', 'pick', 'call', 'show', 'end'].every(k => kinds[k] > 0), `every kind of step was met: ${JSON.stringify(kinds)}`);
assert(sums.strong * 2 < sums.relaxed, `Strong gives away less than Relaxed (${sums.strong.toFixed(2)} against ${sums.relaxed.toFixed(2)})`);

// A game that was changed, cut short or begun before games were kept is left out
const item = keep(game().s, 0), broken = f => { const x = copy(item); f(x); return A.replay(x) || A.replay(x, true); };
assert(A.replay(null) === null && A.replay({}) === null && broken(x => { delete x.log; }) === null && broken(x => { delete x.scores; }) === null, 'nothing to look back at');
assert(broken(x => { x.log.pop(); }) === null && broken(x => { x.log.length = 3; }) === null && broken(x => { x.log[5].acts.pop(); }) === null && broken(x => { x.scores[0]++; }) === null, 'a game without its end, or with another');
assert(broken(x => { x.log[0].hands[0][0] = 'x'; }) === null && broken(x => { x.log[0].hands[1] = x.log[0].hands[0]; }) === null && broken(x => { x.log[0].acts[0] = [99]; }) === null && broken(x => { x.log[0].acts[0] = { type: 'play' }; }) === null, 'cards that are not cards');
{ const old = H.start(random); delete old.log; while (old.phase !== 'over') { const seat = H.waiting(old)[0]; H.act(old, seat, coach.choose(H.view(old, seat), false, random), () => {}, random); } assert(H.view(old, 0).log === undefined && H.check(H.view(old, 1)), 'a game begun before the update still ends'); }
{ const v = copy(H.view(game().s, 1)); v.log[0].deck[0] = '<b>'; assert(!H.check(v), 'a friend cannot send a log that is not one'); }

// Headlines, a tie included, and the names of the choices
for (const winner of [0, 1, null]) for (const cards of [-.4, 0, .4]) for (const play of [-.4, 0, .4]) assert(/^[A-Z]/.test(A.headline({ cards, play }, winner, 0, 'the computer')), 'a headline');
assert(/tie/.test(A.headline({ cards: 0, play: 0 }, null, 0, 'Sam')) && !/tie/.test(A.headline({ cards: .5, play: 0 }, 0, 0, 'Sam')), 'a tie is called one');
const P = (card, take) => ({ type: 'play', card, take }), rate = (...l) => l.map(([a, score]) => ({ a, score, points: 0 })), name = (a, r) => N.one(A.weigh(a, r));
for (const [score, want] of [[.4995, 'best'], [.495, 'good'], [.48, 'slip'], [.46, 'mistake'], [.4, 'blunder']]) assert(name(P(8), rate([P(4), .5], [P(8), score])) === want, `${score} is a ${want}`);
assert(name(P(8), rate([P(4), .015], [P(8), 0])) === null && N.one(null) === null, 'no name when the game is decided, or there was nothing to choose');
assert(Math.abs(A.weigh(P(2), rate([P(2), .5], [P(3), .5], [P(8), .44])).gap - .06) < 1e-9, 'two plain cards of a month are the same card: what counts is the next different one');
const bird = (list, rounds, winner = 1) => N.bird(list, list.map(() => ({ seat: 0 })), list.map(() => ({ before: .5 })), 0, winner, rounds), many = n => Array(n).fill('best');
assert(bird(many(40), 6) === 'crane' && bird(many(33), 6, 0) === 'swallow' && bird(many(46), 6) === 'owl' && bird(many(80), 12) === 'crane' && bird([...many(38), 'mistake'], 6) === 'sandpiper', 'the birds, by how long the game was');
assert(K.facts({ game: 'Hanafuda', bird: 'crane', list: many(12), accuracy: 90, before: [], won: null, moves: 6, word: 'round', thing: 'choice', them: 'Sam' }).line.includes('draw after 6 rounds'), 'the card about a tie');

console.log(`${Object.values(kinds).reduce((a, b) => a + b)} steps looked back at, ${judged} games judged; Strong gave away ${sums.strong.toFixed(2)}, Relaxed ${sums.relaxed.toFixed(2)}`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
