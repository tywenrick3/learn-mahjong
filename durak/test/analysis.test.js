// Looking back at a finished game. Run from the project folder:  node durak/test/analysis.test.js
const D = require('../js/rules.js'), T = require('../js/think.js'), coach = require('../js/coach.js'), A = require('../js/analysis.js'), N = require('../js/names.js'), K = require('../../js/gamecard.js'), teach = require('../js/teach.js'), { LESSONS } = require('../js/lessons.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const copy = x => JSON.parse(JSON.stringify(x));
let seed = 20261226;
const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;

// Play a game as the table does, keeping what each choice looked like at the time
function game({ players = 2, teams = false, transfer = false, strong = null } = {}) {
  const s = D.start(random, undefined, { players, teams, transfer, swap: true }), seen = [];
  while (!D.over(s)) {
    const seat = s.six !== null && D.canSwap(s, s.six) && random() < .5 ? s.six : D.waiting(s)[0], v = D.view(s, seat);
    assert(s.hands.every((h, i) => D.view(s, i).log === undefined), 'nothing is told before the end');
    const a = seat !== D.waiting(s)[0] || (D.canSwap(s, seat) && random() < .5) ? { type: 'swap' } : strong === seat ? T.rate(v, 100)[0].a : coach.choose(v, false, random), n = s.log.acts.length;
    for (const wrong of [{ type: 'beat', card: 99, on: 1 }, { type: 'attack', cards: 7 }, { type: 'attack', cards: [99] }, { type: 'x' }, null]) assert(!D.act(s, seat, wrong) && s.log.acts.length === n, 'what is not allowed is not written down');
    seen.push({ v, a, seat });
    let last = null;
    assert(D.act(s, seat, a, () => { last = D.over(s) ? D.view(s, 0) : null; }), 'a move is made');
    if (D.over(s)) assert(last.log.acts.length === s.log.acts.length, 'the last thing a friend is told has the whole game');
  }
  return { s, seen };
}
const keep = (s, me) => { const v = copy(D.view(s, me)); return { when: 1, me, winner: v.winner, fool: v.fool, log: v.log }; };

const kinds = {}, sums = { strong: 0, relaxed: 0 }, links = {}, until = Date.now() + 25000;
let judged = 0, steps = 0;
for (let k = 0; k < 120; k++) {
  const teams = k % 5 === 4, players = teams ? 4 : [2, 2, 3, 4][k % 5], two = players === 2, me = k % players, { s, seen } = game({ players, teams, transfer: k % 2 === 0, strong: two && k < 20 ? 0 : null }), item = keep(s, me), list = A.replay(item);
  assert(D.check(copy(D.view(s, 1))), 'a friend can be sent the finished game');
  assert(list && A.replay(item, true), `game ${k} plays back`);
  if (!list) continue;
  steps += list.length;
  for (const x of list) kinds[x.kind] = (kinds[x.kind] || 0) + 1;
  assert(list.length === seen.length && list.every((x, i) => JSON.stringify(x.see) === JSON.stringify(seen[i].v) && x.seat === seen[i].seat), 'each choice is seen exactly as it was at the table');
  assert(list.every((x, i) => coach.same(x.a, seen[i].a)), 'and it is the choice that was made');
  assert(list.every(x => x.see.hands.every((h, i) => i === x.seat || h.every(c => c === null)) && !('deck' in x.see) && !('log' in x.see)), 'nothing is judged on cards that player could not see');
  assert(list.every(x => x.v.me === me && (x.v.phase === 'over' || x.v.hands.every((h, i) => i === me || h.every(c => c === null)))), 'the others’ cards stay hidden until the end');
  assert(list.every(x => x.kind === 'swap' || x.v.table.length), 'the attack is still on the table when a card is looked at');
  const end = A.end(list), last = list[list.length - 1];
  assert(end.phase === 'over' && end.fool === s.fool && T.outlook(last.s, me) === A.result(item), 'it ends as it ended');
  assert(last.s.log === undefined, 'a copy for thinking keeps no log');
  if (Date.now() > until || k > 60) continue;
  judged++;
  const turns = list.map(x => A.choice(x) && (two || x.seat === me) ? A.weigh(x.see, x.a, T.rate(x.see, 100)) : null), sum = A.summary(list, turns, item);
  list.filter((x, i) => i % 6 === 0).forEach(x => { const c = T.outlook(x.s, me); assert(c >= 0 && c <= 1, 'a chance'); });
  assert(turns.every(t => !t || (t.mine && t.cost >= 0 && t.cost <= 1)), 'a choice never costs less than nothing');
  assert(Math.abs(sum.cards + sum.play + A.opening(item) - A.result(item)) < 1e-9, 'cards and choices add up to the result');
  assert(sum.worst.length <= 6 && sum.worst.every(i => list[i].seat === me && A.bad(turns[i])), 'the worst are your own mistakes');
  assert(/^[A-Z][^A-Z]*$/.test(A.headline(sum, item, 'the computer')), 'a headline');
  if (two && k < 20) { sums.strong += (me === 0 ? sum.mine : sum.theirs).cost; sums.relaxed += (me === 0 ? sum.theirs : sum.mine).cost; }
  // the lesson a mistake points to
  turns.forEach((t, i) => {
    if (!A.bad(t)) return;
    const l = teach.lesson(list[i].see, t.best.a, t.a, t.sure), b = t.best.a, v = list[i].see;
    links[l] = (links[l] || 0) + 1;
    assert(l === null || l in teach.LESSONS, `${l} is a lesson`);
    if (l === 'Taking on purpose') assert(b.type === 'take', 'taking was better');
    if (l === 'Passing it back') assert(v.transfer && (b.type === 'transfer' || b.cards.length > 1), 'only where an attack can be passed back');
    if (l === 'Beating a card') assert(T.cost(b.card, D.suit(v.trump)) < T.cost(t.a.card, D.suit(v.trump)), 'a cheaper card was better');
    if (l === 'Making them spend trumps') assert(D.suit(b.cards[0]) !== D.suit(v.trump) && !T.hidden(v).some(c => D.suit(c) === D.suit(b.cards[0]) && D.high(c) > D.high(b.cards[0])), 'only a trump beats the better card');
  });
}
assert(['attack', 'beat', 'transfer', 'take', 'done', 'swap'].every(k => kinds[k] > 0), `every kind of step was met: ${JSON.stringify(kinds)}`);
assert(judged >= 15 && sums.strong < sums.relaxed, `Strong gives away less than Relaxed (${sums.strong.toFixed(2)} against ${sums.relaxed.toFixed(2)})`);
for (const [title, n] of Object.entries(teach.LESSONS)) assert(LESSONS[n - 1] && LESSONS[n - 1].title === title, `lesson ${n} is ${title}`);
assert(Object.keys(links).length > 5, `several lessons come up: ${JSON.stringify(links)}`);

// A game that was changed, cut short or begun before games were kept is left out
const item = keep(game().s, 0), broken = f => { const x = copy(item); f(x); return A.replay(x) || A.replay(x, true); };
assert(A.replay(null) === null && A.replay({}) === null && broken(x => { delete x.log; }) === null && broken(x => { x.me = 5; }) === null && broken(x => { delete x.me; }) === null, 'nothing to look back at');
assert(broken(x => { x.log.acts.pop(); }) === null && broken(x => { x.log.acts.push('take'); }) === null && broken(x => { x.fool = 1 - x.fool; }) === null && broken(x => { x.log.acts[0] = [99]; }) === null && broken(x => { x.log.acts[0] = null; }) === null, 'a game without its end, or with another');
assert(broken(x => { x.log.hands[0][0] = 'x'; }) === null && broken(x => { x.log.hands[1] = x.log.hands[0]; }) === null && broken(x => { x.log.dealer = 9; }) === null, 'cards that are not cards');
{ const old = D.start(random); delete old.log; while (!D.over(old)) { const seat = D.waiting(old)[0]; D.act(old, seat, coach.choose(D.view(old, seat), false, random)); } assert(D.view(old, 0).log === undefined && D.check(copy(D.view(old, 1))), 'a game begun before the update still ends'); }
{ const v = copy(D.view(game().s, 1)); v.log.deck[0] = '<b>'; assert(!D.check(v), 'a friend cannot send a log that is not one'); }
{ const s = D.start(random); assert(!D.check({ ...copy(D.view(s, 1)), log: copy(s.log) }), 'nor one before the end'); }

// The names of the choices, and the birds
const at = c => ({ type: 'attack', cards: [c] }), v = { hands: [[], []], trump: 5 }, rate = (...l) => l.map(([a, score]) => ({ a, score, sure: false })), name = (score, players = 2) => N.one(A.weigh({ ...v, hands: Array(players).fill([]) }, at(8), rate([at(7), .5], [at(8), score])));
for (const [score, want] of [[.495, 'best'], [.47, 'good'], [.43, 'slip'], [.35, 'mistake'], [.2, 'blunder']]) assert(name(score) === want, `${score} is a ${want}`);
assert(name(.43, 4) === 'mistake', 'with four players the same loss counts for more');
assert(N.one(A.weigh(v, at(8), rate([at(7), .01], [at(8), 0]))) === null && N.one(null) === null, 'no name when the game is decided, or there was nothing to choose');
const bird = (n, won, players = 2, extra = []) => { const list = [...Array(n).fill('best'), ...extra]; return N.bird(list, list.map(() => ({ seat: 0, see: { hands: Array(players).fill([]) } })), list.map(() => ({ before: .5 })), 0, won); };
assert(bird(24, true) === 'crane' && bird(16, true) === 'swallow' && bird(16, false) === 'crane' && bird(33, true) === 'owl' && bird(16, true, 4) === 'crane' && bird(20, false, 2, ['mistake']) === 'sandpiper', 'the birds, by how long the game was');
assert(K.facts({ game: 'Durak', bird: 'crane', list: Array(12).fill('best'), accuracy: 90, before: [], won: true, moves: 9, ended: 'You got out, after 9 attacks' }).sent === 'You got out, after 9 attacks.', 'the card says how it ended');

console.log(`${steps} steps looked back at, ${judged} games judged; Strong gave away ${sums.strong.toFixed(2)}, Relaxed ${sums.relaxed.toFixed(2)}; ${JSON.stringify(links)}`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
