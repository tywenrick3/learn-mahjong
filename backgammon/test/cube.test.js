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

// --- In a match ---
const score = (mine, theirs, stake = 1, crawford = false) => ({ away: [mine, theirs], stake, crawford });
const at = (win, match, g = 0, owner = cube.MIDDLE) => cube.judge({ phase: 'contact', probabilities: { win, win_gammon: g * win, lose_gammon: g * (1 - win) } }, P({ 6: 5, 24: -2 }), owner, match);
let fair = true, better = true, steady = true;
for (let a = 1; a <= 7; a++) for (let b = 1; b <= 7; b++) for (const n of [1, 2, 3, 4, 6, 8]) {
  const m = score(a, b);
  if (!near(cube.after(m, n), 1 - cube.after(score(b, a), -n), 2e-5)) fair = false;
  if (cube.after(m, n) <= cube.after(m, -n) || cube.after(m, n + 1) < cube.after(m, n)) better = false;
  if (n > 4) continue;
  for (const own of [1, 0, -1]) for (let p = .02; p < .97; p += .05) { const x = at(p, score(a, b, n), .2, own), y = at(p + .05, score(a, b, n), .2, own); if (![x.hold, x.taken].every(Number.isFinite) || y.hold < x.hold - 1e-9 || y.taken < x.taken - 1e-9) steady = false; }
}
assert(fair, 'both players see the same match from opposite sides');
assert(better, 'more points never hurt');
assert(steady, 'better chances are never worth less, at any score');
assert(cube.after(score(1, 3, 1, true), -1) === .51197 && cube.after(score(2, 3), 1) === .75076 && cube.after(score(2, 2), 2) === 1, 'the game after the one without doubling has its own chances');
assert(near(cube.equity({ win: .5, win_gammon: .1, lose_gammon: .1 }, score(5, 5)), 0) && near(cube.equity({ win: 1 }, score(3, 4)), 1) && near(cube.equity({ win: 0 }, score(3, 4)), -1), 'a plain win is worth 1 and a plain loss costs 1');
assert(near(cube.equity({ win: .6, win_gammon: .4, lose_gammon: 0 }, score(1, 1)), .2) && cube.equity({ win: .5, win_gammon: .3 }, score(2, 1)) > .5, 'gammons are worth nothing when both need a point, and a lot when you need two');
const long = at(.72, score(7, 7), .2), money = cube.judge({ phase: 'contact', probabilities: { win: .72, win_gammon: .144, lose_gammon: .056 } }, P({ 6: 5, 24: -2 }), cube.MIDDLE);
assert(near(long.hold, money.hold, .08) && near(long.taken, money.taken, .12), 'far from the end of a match the choices are nearly those of a single game');
assert(at(.3, score(3, 1)).double && at(.05, score(4, 1)).double, 'they need one point: double at the first chance, whatever your chances are');
assert(at(.55, score(2, 1)).take === false && at(.55, score(3, 1)).take, 'and they can give up one game for free only when you need an even number');
assert(at(.51, score(2, 2)).double && at(.66, score(2, 2)).take && !at(.69, score(2, 2)).take, 'both need two: double when ahead, take with a third of the wins');
assert(!at(.7, score(2, 4), .25).double && at(.7, score(4, 2), .25).double, 'the player behind in the match doubles sooner than the player ahead');
const moves = [{ position: 'safe', equity: .1, probabilities: { win: .55, win_gammon: 0, lose_gammon: 0 } }, { position: 'bold', equity: .05, probabilities: { win: .5, win_gammon: .3, lose_gammon: .25 } }];
assert(cube.forMatch(moves, null) === moves && cube.forMatch(moves, score(1, 2)).map(m => m.position)[0] === 'safe' && cube.forMatch(moves, score(4, 1)).map(m => m.position)[0] === 'bold', 'the best move can depend on the score');

// --- The last few checkers, where every roll is followed to the end ---
const ending = (mine, theirs, win, owner = cube.MIDDLE, match = null) => cube.judge({ phase: 'race', probabilities: only(win) }, P(Object.fromEntries([...mine.map(p => [p, mine.filter(x => x === p).length]), ...theirs.map(p => [25 - p, -theirs.filter(x => x === p).length])])), owner, match);
const e = ending([5, 1], [1, 1], 23 / 36);
assert(e.last && near(e.hold, 10 / 36, 1e-6) && near(e.taken, 20 / 36, 1e-6) && e.double && e.take, 'your last roll, and 23 of 36 win: double, and it is taken');
const sure = ending([1], [1], 1), lost = ending([6, 6, 6], [1, 1], 1 / 9);
assert(sure.hold === 1 && !sure.double && !sure.take && !lost.double && lost.take, 'nothing to gain when it is won or nearly lost');
assert(near(ending([5, 1], [1, 1], 23 / 36, cube.MINE).hold, e.hold, 1e-6), 'on the last roll it does not matter whose cube it is');
const tied = ending([5, 1], [1, 1], 23 / 36, cube.MIDDLE, score(2, 2)), far = ending([5, 1], [1, 1], 23 / 36, cube.MIDDLE, score(7, 7));
assert(tied.double && near(tied.match.taken, 23 / 36, 1e-6) && far.double && near(far.hold, 10 / 36, 1e-6), 'the same in a match, by the chance of winning it');
assert(!ending([5, 1], [1, 1], 23 / 36, cube.MIDDLE, score(1, 3, 1)).double, 'needing one point there is nothing to double for');
assert(!ending([6, 5, 4, 3], [1, 1, 1, 1], .1).last && !cube.judge({ phase: 'race', probabilities: only(.5) }, P({ 8: 1, 24: -1 }), cube.MIDDLE).last, 'more checkers, or one still on the way home, go by the formula');

console.log(failures ? `\n${failures} FAILED` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
