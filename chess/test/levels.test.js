// The computer's levels are in the right order.  node chess/test/levels.test.js
// Each pair plays in a process of its own, a few at a time. LONG=1 plays more games and prints the scores.
const B = require('../js/board.js'), R = require('../js/rules.js'), S = require('../js/search.js'), C = require('../js/coach.js');
const NAMES = Object.keys(C.LEVELS), GAMES = process.env.LONG ? 16 : 6;
// the strongest looks less far here than on the site, to save time
const look = (x, level) => level === 'first' ? null : S.look(x.from, x.moves, C.LEVELS[level].look || { nodes: 60000, lines: 3 });

function match(low, high) {
  let r = 11, score = 0;
  const random = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let g = 0; g < GAMES; g++) {
    const s = R.start(null, g & 1);
    while (s.phase === 'play' && s.moves.length < 160) {
      const x = R.view(s, s.turn), level = s.turn ? high : low;
      R.act(s, s.turn, C.choose(x, level, look(x, level), random));
    }
    score += s.result && s.result.winner !== null ? s.result.winner : s.phase === 'play' ? 1 / (1 + Math.exp(-(s.white ? 1 : -1) * S.judge(new B.Position(s.fen)) / 150)) : .5;
  }
  return score;
}

if (process.argv[2]) console.log(match(process.argv[2], process.argv[3]));
else (async () => {
  let failures = 0;
  const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
  for (const level of NAMES) assert(C.LEVELS[level].note, `${level} says what it is like`);
  const page = require('fs').readFileSync(require('path').join(__dirname, '../index.html'), 'utf8').match(/<select id="level".*?<\/select>/)[0];
  assert([...page.matchAll(/value="(\w+)"/g)].map(m => m[1]).join() === NAMES.join(), 'the page offers every level, in order');
  const run = require('util').promisify(require('child_process').execFile), pairs = NAMES.slice(1).map((high, i) => [NAMES[i], high]);
  await Promise.all([0, 1, 2].map(async () => {
    for (let p; (p = pairs.pop());) {
      const score = Number((await run(process.execPath, [__filename, ...p])).stdout);
      if (process.env.LONG) console.log(`${p[1]} against ${p[0]}: ${score.toFixed(1)} of ${GAMES}`);
      assert(score > GAMES * .5, `${p[1]} beats ${p[0]}: ${score.toFixed(1)} of ${GAMES}`);
    }
  }));
  console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
  process.exit(failures ? 1 : 0);
})();
