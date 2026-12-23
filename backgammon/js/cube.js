// cube.js — when to double, and when to take. No DOM here.
//
// Everything is counted in stakes before the double: giving up costs 1. The engine
// says how often each side wins, singly or doubly; it knows nothing of the cube. What
// owning the cube is worth is added here, by Janowski's formula: the truth lies
// between a cube nobody can ever turn again and one that is always turned at
// the perfect moment.

const cube = (() => {
  const R = typeof module !== 'undefined' ? require('./rules.js') : { flip, pipCount, winValue };
  const MINE = 1, MIDDLE = 0, THEIRS = -1; // who may double next

  const REACH = .68; // how close to the perfect moment a cube is usually turned
  const between = (p, x1, y1, x2, y2) => y1 + (p - x1) / (x2 - x1) * (y2 - y1);

  // What the position is worth to the player about to roll, for a cube of 1
  function worth(chances, owner, reach = REACH) {
    const { win: p, win_gammon: g = 0, win_backgammon: b = 0, lose_gammon: lg = 0, lose_backgammon: lb = 0 } = chances;
    if (p <= 0 || p >= 1) return p <= 0 ? -1 - lg - lb : owner === THEIRS ? 1 + g + b : Math.max(1, 1 + g + b);
    const W = 1 + (g + b) / p, L = 1 + (lg + lb) / (1 - p);
    const take = (L - .5) / (W + L + .5), cash = (L + 1) / (W + L + .5);
    const low = owner !== MINE && p < take, high = owner !== THEIRS && p > cash;
    const live = low ? between(p, 0, -L, take, -1)
      : high ? between(p, cash, 1, 1, W)
      : between(p, ...(owner === MINE ? [0, -L] : [take, -1]), ...(owner === THEIRS ? [1, W] : [cash, 1]));
    return (1 - reach) * (p * (W + L) - L) + reach * live;
  }

  // A race is easier to judge, and the shorter it is the fewer chances are left to turn the cube
  function reachOf(position, phase) {
    return phase === 'race' ? Math.max(.4, Math.min(.7, .55 + R.pipCount(position) * .00125)) : REACH;
  }

  // hold: worth of playing on. taken: worth if doubled and taken. Both for the player who may double.
  function decide(hold, taken) {
    return { hold, taken, double: Math.min(taken, 1) > hold, take: taken <= 1, tooGood: hold > 1 && taken > 1 };
  }

  function judge(answer, position, owner) {
    const reach = reachOf(position, answer.phase);
    return decide(worth(answer.probabilities, owner, reach), 2 * worth(answer.probabilities, THEIRS, reach));
  }

  // What a choice gave up, in stakes before the double: 'double' or 'wait' for the player on
  // turn, 'take' or 'drop' for the other
  function cost(j, choice) {
    const best = Math.max(j.hold, Math.min(j.taken, 1)), paid = Math.min(j.taken, 1);
    return choice === 'double' ? best - paid : choice === 'wait' ? best - j.hold : choice === 'take' ? j.taken - paid : 1 - paid;
  }

  return { cost, MINE, MIDDLE, THEIRS, worth, reachOf, decide, judge };
})();

if (typeof module !== 'undefined') module.exports = { cube };
