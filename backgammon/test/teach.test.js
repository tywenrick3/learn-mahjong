// The lesson a review points to after a mistake.  node backgammon/test/teach.test.js
const R = require('../js/rules.js'), T = require('../js/teach.js'), { quick } = require('../js/quick.js'), { LESSONS } = require('../js/lessons.js');
let failures = 0, seed = 12;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, die = () => 1 + Math.floor(random() * 6);
for (const [title, n] of Object.entries(T.LESSONS)) assert(LESSONS[n - 1] && LESSONS[n - 1].title === title, `lesson ${n} is ${title}`);

const board = text => { const p = Array(26).fill(0); for (const x of text.split(' ')) { const [i, n] = x.split(':').map(Number); p[i] = n; } return p; };
const play = (pos, steps) => steps.split(' ').reduce((p, s) => { const [from, to] = s.split('/').map(Number); return R.applyStep(p, { from, to }); }, pos);
const START = '1:-2 6:5 8:3 12:-5 13:5 17:-3 19:-5 24:2';
// what should come of it, the board, the better move, the one played
for (const [want, text, best, played] of [
  ['Good first moves', START, '8/5 6/5', '24/23 13/10'],
  ['Hitting and safety', '1:-2 4:1 6:4 8:3 9:1 12:-4 13:4 14:-1 17:-2 19:-5 23:-1 24:2', '13/10 10/4', '24/21 13/7'],
  ['A safe place on their side', '2:-1 6:4 8:3 9:-1 12:-1 13:3 14:-2 16:-3 19:-5 20:1 21:2 23:-2 24:1 25:1', '25/22 24/20', '25/21 20/17'],
  ['Run, wait or attack?', '1:2 2:-1 4:2 5:2 6:3 8:2 13:3 14:1 19:-5 21:-3 23:-5 24:-1', '8/2 6/2', '14/10 10/4'],
  ['Taking a risk on purpose', '1:3 2:3 3:3 4:3 5:-2 6:1 8:2 16:-1 19:-2 20:-1 21:-3 22:-2 23:-2 24:-2', '6/2 4/1', '8/4 4/1'],
  ['Bringing them home well', '1:3 2:4 3:1 22:-3 23:-5 24:-4', '3/0 1/0', '3/0 2/1'],
]) { const pos = board(text), got = T.lesson(pos, play(pos, best), play(pos, played)); assert(got === want, `${best}, not ${played}: ${got}, not ${want}`); }

// Whatever is played, it names a lesson there is or none
const seen = {};
for (let g = 0; g < 40; g++) {
  let pos = R.START_POSITION;
  for (let n = 0; n < 300; n++) {
    const a = die(), b = die(), legal = R.legalTurns(pos, a, b), best = quick.turn(pos, [a, b]).reduce(R.applyStep, pos), mine = legal[Math.floor(random() * legal.length)].position;
    if (best.join() !== mine.join()) { const l = T.lesson(pos, best, mine); seen[l] = (seen[l] || 0) + 1; assert(l === null || l in T.LESSONS, `${l} is a lesson`); }
    if (R.checkersOff(best) === 15) break;
    pos = R.flip(best);
  }
}
assert(Object.keys(T.LESSONS).filter(l => l !== 'Doubling').every(l => seen[l]) && seen.null, `each comes up: ${JSON.stringify(seen)}`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
