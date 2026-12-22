// node backgammon/test/dice.test.js — a throw always ends on the number the
// game chose, however hard it is thrown and whatever it bumps into.
const dice = require('../js/dice.js');
let failed = 0;
const assert = (ok, what) => { if (!ok) { failed++; console.log('FAILED:', what); } };
const E = dice.EDGE;
let longest = 0, throws = 0;
for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let k = 0; k < 25; k++) {
  const go = () => { const t = Math.random() * 7, v = 750 + Math.random() * 1150; return { vx: Math.cos(t) * v, vy: Math.sin(t) * v }; };
  const at = () => ({ x: Math.random() * 1020, y: Math.random() * 680 });
  const { frames, knocks } = dice.simulate([{ n: a, ...at(), ...go() }, { n: b, ...at(), ...go() }]);
  const end = frames[frames.length - 1];
  throws++;
  longest = Math.max(longest, frames.length / 120);
  assert(dice.showing(end[0].m) === a && dice.showing(end[1].m) === b, `${a}-${b} ends on its numbers`);
  assert(end.every(d => d.m[2].some(v => Math.abs(v) > .999999)), 'dice lie flat');
  assert(end.every(d => d.z === 0 && d.x >= E.left - 1 && d.x <= E.right + 1 && d.y >= E.top - 1 && d.y <= E.bottom + 1), 'dice stay on the board');
  assert(Math.hypot(end[0].x - end[1].x, end[0].y - end[1].y) > 60, 'dice do not lie on each other');
  assert(knocks.length > 1 && knocks.every(q => q.strength > 0 && q.strength <= 1), 'dice make themselves heard');
}
assert(longest < 2.5, `the longest throw took ${longest.toFixed(2)} s`);
console.log(`${throws} throws, longest ${longest.toFixed(2)} s`);
console.log(failed ? `${failed} FAILED` : 'ALL TESTS PASSED');
process.exit(failed ? 1 : 0);
