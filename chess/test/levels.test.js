// The computer's levels are in the right order.  node chess/test/levels.test.js
const B = require('../js/board.js'), R = require('../js/rules.js'), S = require('../js/search.js'), C = require('../js/coach.js');
let failures = 0, r = 11;
const random = () => (r = r * 16807 % 2147483647) / 2147483647, assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const LOOK = { easy: 5000, steady: 5000, hard: 5000, strong: 25000 }, ORDER = process.env.LONG ? 16 : 6;
for (const [low, high] of [['first', 'easy'], ['easy', 'steady'], ['steady', 'hard'], ['hard', 'strong']]) {
  let score = 0;
  for (let g = 0; g < ORDER; g++) {
    const s = R.start(null, g & 1);
    while (s.phase === 'play' && s.moves.length < 160) {
      const x = R.view(s, s.turn), level = s.turn ? high : low;
      R.act(s, s.turn, C.choose(x, level, LOOK[level] ? S.look(x.from, x.moves, { nodes: LOOK[level], lines: 4 }) : null, random));
    }
    score += s.result && s.result.winner !== null ? s.result.winner : s.phase === 'play' ? 1 / (1 + Math.exp(-(s.white ? 1 : -1) * S.judge(new B.Position(s.fen)) / 150)) : .5;
  }
  if (process.env.LONG) console.log(`${high} against ${low}: ${score.toFixed(1)} of ${ORDER}`);
  assert(score > ORDER * .5, `${high} beats ${low}: ${score.toFixed(1)} of ${ORDER}`);
}
console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
