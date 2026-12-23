// Review sums. Run from the project folder:  node backgammon/test/analysis.test.js [seed]
// A simple stand-in for the engine keeps this quick: the sums must hold for any engine.
const R = require('../js/rules.js');
const { BackgammonGame } = require('../js/game.js');
const { analysis } = require('../js/analysis.js');

let failures = 0;
const assert = (cond, msg) => { if (!cond) failures++; console.log(cond ? 'ok:' : 'FAIL:', msg); };
let seed = Number(process.argv[2]) || 1;
const random = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const near = (a, b) => Math.abs(a - b) < .01;

function analyze(position, dice) { // judged by the race alone
  const moves = R.legalTurns(position, ...dice).map(t => {
    const value = R.winValue(t.position), lead = R.opponentPipCount(t.position) - R.pipCount(t.position);
    const win = value ? 1 : 1 / (1 + Math.exp(-lead / 25));
    return { position: t.position, equity: value || 2 * win - 1, probabilities: { win, win_gammon: 0, lose_gammon: 0 } };
  });
  return Promise.resolve(moves.sort((a, b) => b.equity - a.equity));
}
function play() {
  const g = new BackgammonGame({ random });
  while (g.phase !== 'over') {
    if (g.phase === 'roll') g.roll();
    for (let o; (o = g.options()).length;) { const s = random() < .5 ? o[0] : o[Math.floor(random() * o.length)]; g.play(s.from, s.to); }
    g.finish();
  }
  return g;
}

(async () => {
  let sums = true, sides = true, graded = true, worst = true, said = true, packed = true;
  for (let n = 0; n < 12; n++) {
    const g = play(), sofar = [];
    const weighed = await analysis.weighAll(g.record, [analyze, analyze, analyze], w => sofar.push(analysis.turns(g.record, w).length));
    const turns = analysis.turns(g.record, weighed);
    if (turns.length !== g.record.length || sofar.at(-1) !== turns.length) packed = false;
    if (JSON.stringify(analysis.turns(g.record, JSON.parse(JSON.stringify(weighed)))) !== JSON.stringify(turns)) packed = false;
    for (const me of [0, 1]) {
      const s = analysis.summary(turns, me), won = g.result.winner === me;
      if (!near(s.dice + s.play, (won ? 1 : -1) * g.result.value)) sums = false;
      if (s.worst.some(i => g.record[i].player !== me) || s.worst.length > 6 || s.worst.some((i, k) => k && i <= s.worst[k - 1]) || turns.some((t, i) => t.player === me && analysis.bad(t) && !s.worst.includes(i) && s.worst.some(w => turns[w].cost < t.cost))) worst = false;
      if (!analysis.headline(s, won, 'Sam')) said = false;
    }
    const a = analysis.summary(turns, 0), b = analysis.summary(turns, 1);
    if (!near(a.dice, -b.dice) || !near(a.play, -b.play)) sides = false;
    turns.forEach((t, i) => {
      if (t.cost < 0 || (t.choices === 1) !== (t.grade === 'forced')) graded = false;
      if (i && !near(t.before.win, 1 - turns[i - 1].played.win)) graded = false;
    });
  }
  assert(sums, 'dice and moves together add up to the result, for either player');
  assert(sides, 'the two players see the same game from opposite sides');
  assert(graded, 'forced turns are not graded, and each turn starts where the last one ended');
  assert(worst, 'the costliest moves are your own, in the order they were played, six at most');
  assert(packed, 'answers can arrive in any order, and kept answers give the same review');
  assert(said, 'every game gets a headline');

  const line = (dice, moves, won) => analysis.headline({ dice, play: moves }, won, 'Sam');
  assert(line(-.8, 1.8, true) === 'You outplayed Sam, even with the dice against you', 'won against the dice');
  assert(line(1.8, -.8, true) === 'The dice carried you this time', 'won by the dice');
  assert(line(-1.8, .8, false) === 'You outplayed Sam, but the dice went their way', 'lost to the dice');
  assert(line(.8, -1.8, false) === 'Sam won it with better moves', 'lost to better moves');
  let threw = false;
  try { analysis.weigh({ after: [1] }, [{ position: [2] }]); } catch (err) { threw = true; }
  assert(threw, 'a move the engine does not list is refused');
  console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
  process.exit(failures ? 1 : 0);
})();
