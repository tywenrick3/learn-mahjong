// The simple player that stands in for the engine.  node backgammon/test/quick.test.js
const R = require('../js/rules.js'), { quick } = require('../js/quick.js');
let failures = 0, seed = 7;
const assert = (ok, msg) => { if (!ok) failures++; console.log(ok ? 'ok:' : 'FAIL:', msg); };
const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const die = () => 1 + Math.floor(random() * 6);
const after = steps => steps.reduce(R.applyStep, R.START_POSITION).join();
for (const [dice, want, name] of [[[3, 1], [[8, 5], [6, 5]], 'makes the 5-point'], [[6, 1], [[13, 7], [8, 7]], 'makes the bar-point'], [[4, 2], [[8, 4], [6, 4]], 'makes the 4-point']])
  assert(after(quick.turn(R.START_POSITION, dice)) === after(want.map(([from, to]) => ({ from, to }))), `with ${dice.join(' and ')} it ${name}`);
let won = 0, slowest = 0, wrong = 0;
const GAMES = 300;
for (let g = 0; g < GAMES; g++) {
  let pos = R.START_POSITION, simple = g % 2 === 0;
  for (let n = 0; n < 2000; n++) {
    const a = die(), b = die(), legal = R.legalTurns(pos, a, b);
    let next;
    if (simple) {
      const t = process.hrtime.bigint(), steps = quick.turn(pos, [a, b]);
      slowest = Math.max(slowest, Number(process.hrtime.bigint() - t) / 1e6);
      next = steps.reduce(R.applyStep, pos);
      if (!legal.some(l => l.position.join() === next.join())) wrong++;
    } else next = legal[Math.floor(random() * legal.length)].position;
    if (R.checkersOff(next) === 15) { won += simple; break; }
    pos = R.flip(next); simple = !simple;
  }
}
assert(!wrong, 'every turn it makes is legal');
assert(won > GAMES * .95, `it beats random moves (${won} of ${GAMES})`);
assert(slowest < 100, `it is quick (${slowest.toFixed(1)} ms at most)`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
