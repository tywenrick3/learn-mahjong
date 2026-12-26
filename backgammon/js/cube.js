// cube.js — when to double, and when to take. No DOM here.
//
// Everything is counted in stakes before the double: giving up costs 1. The engine
// says how often each side wins, singly or doubly; it knows nothing of the cube. What
// owning the cube is worth is added here, by Janowski's formula: the truth lies
// between a cube nobody can ever turn again and one that is always turned at
// the perfect moment.
//
// In a match points are only worth what they do for your chance of winning it. Then the
// same sums are done with those chances, and turned back into stakes: +1 for winning this
// game at the stake, -1 for losing it. `match` is { away: [yours, theirs], crawford, stake },
// from game.matchFor(player).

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

  // ---------- The match score ----------
  // How often a player who needs one number of points (down) wins against one who needs another
  // (across), 1 to 7, with equal play. When one of them needs a single point, the next game is the one without
  // doubling. The numbers are the Kazaross-XG2 table: https://bkgm.com/articles/Keith/KazarossXG2MET/
  const TABLE = [
    [.5, .67736, .75076, .81436, .84179, .88731, .90724],
    [.32264, .5, .59947, .66870, .74359, .79940, .84225],
    [.24924, .40053, .5, .57150, .64795, .71123, .76209],
    [.18564, .33130, .42850, .5, .57732, .64285, .69924],
    [.15821, .25641, .35205, .42268, .5, .56635, .62638],
    [.11269, .20060, .28877, .35715, .43365, .5, .56261],
    [.09276, .15775, .23791, .30076, .37362, .43739, .5],
  ];
  // The same for the player behind once that game has been played, by the points they need
  const BEHIND = [1, .5, .48803, .32264, .31002, .19012, .18072, .11559];

  // Your chance of winning the match once this game has given `points` to you, or to them if below 0
  function after({ away: [mine, theirs] }, points) {
    const a = mine - Math.max(0, points), b = theirs - Math.max(0, -points);
    if (a <= 0 || b <= 0) return a <= 0 ? 1 : 0;
    if (Math.min(mine, theirs) > 1) return TABLE[a - 1][b - 1];
    return b === 1 ? BEHIND[a] : 1 - BEHIND[b];
  }

  // What winning and losing come to on average at this stake, gammons and all
  function ends(chances, match, stake) {
    const { win: p, win_gammon: g = 0, win_backgammon: b = 0, lose_gammon: lg = 0, lose_backgammon: lb = 0 } = chances;
    const mean = (all, two, three, sign) => all <= 0 ? after(match, sign * stake)
      : ((all - two) * after(match, sign * stake) + (two - three) * after(match, sign * 2 * stake) + three * after(match, sign * 3 * stake)) / all;
    return [mean(1 - p, lg, lb, -1), mean(p, g, b, 1)];
  }

  // From a chance of winning the match to stakes, and what a position is worth with no more doubling
  function inStakes(m, match, stake = match.stake) { const w = after(match, stake), l = after(match, -stake); return (2 * m - w - l) / (w - l); }
  function equity(chances, match) { const [l, w] = ends(chances, match, match.stake); return inStakes(l + chances.win * (w - l), match); }

  // The engine's moves, put in order of what they are worth at this score
  function forMatch(moves, match) {
    return match ? moves.map(m => ({ ...m, equity: equity(m.probabilities, match) })).sort((a, b) => b.equity - a.equity) : moves;
  }

  // The chance of winning the match from here, for a cube at this stake
  function worthInMatch(chances, owner, match, stake, reach) {
    // With the cube always turned at the perfect moment: corners of a line that rises with the chance of
    // winning. At the first the other side doubles and you may as well give up, at the second it is your turn to
    const corners = (cube, owner) => {
      const [l, w] = ends(chances, match, cube), open = who => !match.crawford && cube < 64 && cube < match.away[who];
      const given = who => { const line = corners(cube * 2, who ? MINE : THEIRS), at = after(match, who ? -cube : cube); return [where(line, at), at]; };
      const take = owner !== MINE && open(1) ? given(1) : null, cash = owner !== THEIRS && open(0) ? given(0) : null;
      return [[0, l], ...(take ? [take] : []), ...(cash && !(take && cash[0] <= take[0]) ? [cash] : []), [1, w]];
    };
    const along = (line, x, from, to) => { const i = Math.max(1, line.findIndex(c => c[from] >= x)), a = line[i - 1], b = line[i]; return b[from] === a[from] ? b[to] : between(x, a[from], a[to], b[from], b[to]); };
    const where = (line, value) => value >= line[line.length - 1][1] ? 1 : along(line, value, 1, 0);
    const p = Math.min(1, Math.max(0, chances.win)), [l, w] = ends(chances, match, stake);
    return (1 - reach) * (l + p * (w - l)) + reach * along(corners(stake, owner), p, 0, 1);
  }

  // ---------- The last few checkers ----------
  // With so few left there are hardly any turns to come, and the formula above expects too much of them.
  // Here every roll can be followed to the end instead. No gammons: everyone has checkers off.
  const FEW = 3;
  const home = position => { const h = position.slice(1, 7).map(n => Math.max(0, n)), n = h.reduce((a, b) => a + b, 0); return n && n <= FEW && n === position.reduce((a, x) => a + Math.max(0, x), 0) ? h : null; };
  const done = h => !h.some(Boolean);
  // One die: a checker comes in, or goes off if none stands further back
  function step(h, die) {
    const back = h.reduce((last, n, i) => n ? i + 1 : last, 0), out = [];
    h.forEach((n, i) => { const to = i + 1 - die; if (!n || (to < 0 && i + 1 < back)) return; const next = [...h]; next[i]--; if (to > 0) next[to - 1]++; out.push(next); });
    return out.length ? out : [h];
  }
  const once = hands => [...new Map(hands.map(h => [h.join(), h])).values()];
  // The ways a few checkers can stand, by number, and what every roll makes of each: [how likely, the numbers it can lead to]
  const NONE = 0, list = [[0, 0, 0, 0, 0, 0]], number = new Map([[list[0].join(), NONE]]), rolled = [];
  const numbered = h => { const k = h.join(); if (!number.has(k)) { number.set(k, list.length); list.push(h); } return number.get(k); };
  const SIZE = 84; // no more than this many, with FEW checkers
  let kept = { for: '', seen: [] }; // the answers at one score, which do not change
  function rolls(n) {
    if (!rolled[n]) {
      const after = dice => dice.reduce((l, d) => once(l.flatMap(x => step(x, d))), [list[n]]);
      rolled[n] = [];
      for (let a = 1; a < 7; a++) for (let b = 1; b <= a; b++) {
        const all = (a === b ? after([a, a, a, a]) : once([...after([a, b]), ...after([b, a])])).map(numbered);
        rolled[n].push([a === b ? 1 / 36 : 1 / 18, all.includes(NONE) ? [NONE] : all]);
      }
    }
    return rolled[n];
  }
  // The same two answers as judge gives, for the player about to roll. In a match they are chances of winning it
  function lastRolls(mine, theirs, owner, match) {
    const score = match ? `${match.away} ${Boolean(match.crawford)}` : 'none';
    if (kept.for !== score) kept = { for: score, seen: [] };
    const { seen } = kept, { stake } = match || { stake: 1 };
    const paid = (who, cube) => match ? after(match, who ? -cube : cube) : who ? -cube : cube;
    const may = (who, cube, holder) => holder !== 1 - who && (!match || (!match.crawford && cube < 64 && cube < match.away[who]));
    // What it is worth to you when `who` rolls now, and when they may double first
    function roll(a, b, who, cube, holder) {
      const slot = (31 - Math.clz32(cube)) * 6 + who * 3 + (holder === null ? 2 : holder), known = seen[slot] || (seen[slot] = new Float64Array(SIZE * SIZE).fill(NaN)), at = a * SIZE + b;
      if (!Number.isNaN(known[at])) return known[at];
      let sum = 0;
      for (const [p, ways] of rolls(who ? b : a)) {
        let best = NaN;
        for (const h of ways) { const x = h === NONE ? paid(who, cube) : who ? turn(a, h, 0, cube, holder) : turn(h, b, 1, cube, holder); if (!(who ? x >= best : x <= best)) best = x; }
        sum += p * best;
      }
      return known[at] = sum;
    }
    function turn(a, b, who, cube, holder) {
      const wait = roll(a, b, who, cube, holder);
      if (!may(who, cube, holder)) return wait;
      const doubled = Math[who ? 'max' : 'min'](twice(a, b, who, cube), paid(who, cube));
      return Math[who ? 'min' : 'max'](wait, doubled);
    }
    // Without a match every stake is alike, so one of 1 will do
    const twice = (a, b, who, cube) => match ? roll(a, b, who, cube * 2, 1 - who) : 2 * roll(a, b, who, 1, 1 - who);
    const tidy = x => Math.round(x * 1e9) / 1e9, [a, b] = [mine, theirs].map(numbered);
    return { hold: tidy(roll(a, b, 0, stake, owner === MIDDLE ? null : owner === MINE ? 0 : 1)), taken: tidy(twice(a, b, 0, stake)) };
  }

  // hold: worth of playing on. taken: worth if doubled and taken. Both for the player who may double.
  function decide(hold, taken) {
    return { hold, taken, double: Math.min(taken, 1) > hold, take: taken <= 1, tooGood: hold > 1 && taken > 1 };
  }

  // match: only in a match, and then the answer also has the chances of winning it, as the player who may
  // double sees them: if they wait, if the double is taken, and if it is not
  function judge(answer, position, owner, match = null) {
    const mine = home(position), theirs = home(R.flip(position));
    if (mine && theirs && answer.phase === 'race') {
      const { hold, taken } = lastRolls(mine, theirs, owner, match);
      return { ...(match ? { ...decide(inStakes(hold, match), inStakes(taken, match)), match: { hold, taken, dropped: after(match, match.stake) } } : decide(hold, taken)), last: true };
    }
    const reach = reachOf(position, answer.phase);
    if (match) {
      const { stake } = match, chances = answer.probabilities;
      const hold = worthInMatch(chances, owner, match, stake, reach), taken = worthInMatch(chances, THEIRS, match, stake * 2, reach);
      return { ...decide(inStakes(hold, match), inStakes(taken, match)), match: { hold, taken, dropped: after(match, stake) } };
    }
    return decide(worth(answer.probabilities, owner, reach), 2 * worth(answer.probabilities, THEIRS, reach));
  }

  // What a choice gave up, in stakes before the double: 'double' or 'wait' for the player on
  // turn, 'take' or 'drop' for the other
  function cost(j, choice) {
    const best = Math.max(j.hold, Math.min(j.taken, 1)), paid = Math.min(j.taken, 1);
    return choice === 'double' ? best - paid : choice === 'wait' ? best - j.hold : choice === 'take' ? j.taken - paid : 1 - paid;
  }

  return { FEW, lastRolls, after, equity, forMatch, cost, MINE, MIDDLE, THEIRS, worth, reachOf, decide, judge };
})();

if (typeof module !== 'undefined') module.exports = { cube };
