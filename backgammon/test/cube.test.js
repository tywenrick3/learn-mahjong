// Doubling tests. Run from the project folder:  node backgammon/test/cube.test.js
const { cube } = require('../js/cube.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) failures++; console.log(ok ? 'ok:' : 'FAIL:', msg); };
const P = o => { const p = Array(26).fill(0); for (const k in o) p[k] = o[k]; return p; };
const near = (a, b, d = .01) => Math.abs(a - b) < d;
const only = win => ({ win });

// With no turns left the cube is dead: double when ahead, take with one game in four
assert(near(cube.worth(only(.75), cube.THEIRS, 0), .5), 'with no cube to turn, a position is worth the wins less the losses');
const last = p => cube.decide(cube.worth(only(p), cube.MIDDLE, 0), 2 * cube.worth(only(p), cube.THEIRS, 0));
assert(last(.6).double && last(.74).take && !last(.76).take && !last(.49).double, 'on the last roll: double when ahead, take with a quarter of the wins');
// With every turn left and the cube always turned in time: 80% to double, 20% to take
assert(near(cube.worth(only(.8), cube.MIDDLE, 1), 1) && near(cube.worth(only(.2), cube.MIDDLE, 1), -1), 'a cube that is always turned in time is cashed at 80%');
// Owning the cube is worth something, and never less than sharing it
let ordered = true, rising = true;
for (let p = .02; p < .99; p += .01) for (const g of [0, .3]) {
  const c = q => ({ win: q, win_gammon: g * q, win_backgammon: 0, lose_gammon: g * (1 - q), lose_backgammon: 0 });
  const [mine, middle, theirs] = [1, 0, -1].map(o => cube.worth(c(p), o));
  if (mine < middle - 1e-9 || middle < theirs - 1e-9) ordered = false;
  if (cube.worth(c(p + .01), 0) < middle - 1e-9) rising = false;
}
assert(ordered, 'the cube is best held, and worst in the other player\u2019s hands');
assert(rising, 'better chances are never worth less');
assert(cube.worth(only(1), 0) === 1 && cube.worth(only(0), 0) === -1, 'a game already decided');
const race = win => cube.judge({ phase: 'race', probabilities: only(win) }, P({ 6: 5, 5: 5, 4: 5, 19: -5, 20: -5, 21: -5 }), cube.MIDDLE);
assert(!race(.6).double && race(.75).double && race(.75).take && !race(.85).take, 'a race: too early, double and take, double and give up');
const strong = cube.judge({ phase: 'contact', probabilities: { win: .85, win_gammon: .6, lose_gammon: .02 } }, P({ 6: 5, 24: -2 }), cube.MIDDLE);
assert(strong.tooGood && !strong.double && !strong.take, 'with many double wins ahead it is better to play on than to be paid off');
console.log(failures ? `\n${failures} FAILED` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
