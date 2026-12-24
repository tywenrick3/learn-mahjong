// names.js — what a review calls each move of Go, how accurate a game was, and the bird that
// game was like. It works from the turns in analysis.js, in points. No DOM here.
//
//   Brilliant  gives stones up on purpose and it works, or is a best move that a quick look passes over
//   Great      the only good move, when it did not just take stones or save some about to be taken
//   Best, Good, Slip, Mistake, Blunder   by the points given away, see coach.grade
//   A move when nothing was left to gain, or one the coach got wrong too, has no name.

const names = (() => {
  const node = typeof module !== 'undefined', G = node ? require('./rules.js') : go, C = node ? require('./coach.js') : coach, K = node ? require('../../js/gamecard.js') : gamecard;
  const BY_GRADE = { best: 'best', good: 'good', fine: 'slip', mistake: 'mistake', blunder: 'blunder' };
  const QUICK = 10;  // how many times the quick look tries a move, where a full one tries 200
  const ONLY = 4;    // points the next best move has to lose
  const sign = v => G.colourOf(v, v.me) === 1 ? 1 : -1;
  // What the best of the other moves would have lost, among those looked at more than in passing
  const gap = (v, look, p) => { const k = sign(v), l = look.best.filter(m => m.p !== p && m.visits > 1), first = look.best.find(m => m.p === p); return first && l.length ? k * first.lead - Math.max(...l.map(m => k * m.lead)) : 0; };
  // How likely the player to move is to win, 0 to 1. Looks kept from before it was noted go by the points
  const chance = (v, look) => { const black = look.win == null ? 1 / (1 + Math.exp(-look.lead / 2.5)) : look.win; return sign(v) > 0 ? black : 1 - black; };

  // Stones a move lets the other side take at once
  function given(v, p) {
    const c = G.colourOf(v, v.me), r = G.put(v.board, p, c, v.size), seen = new Set();
    let most = 0;
    r.board.forEach((x, s) => {
      if (x !== c || seen.has(s)) return;
      const g = G.group(r.board, s, v.size);
      g.stones.forEach(q => seen.add(q));
      if (g.free.length === 1 && G.put(r.board, g.free[0], 3 - c, v.size)) most = Math.max(most, g.stones.length);
    });
    return r.took.length ? 0 : most;
  }

  // Would a quick look have passed over the best move? ask(moves, size, visits) promises a look
  async function hides(v, look, ask) {
    const best = C.top(v, look);
    return Boolean(best) && gap(v, look, best.p) >= ONLY - 1 && (await ask(v.moves, v.size, QUICK)).best[0]?.p !== best.p;
  }

  function special(v, t, look) {
    if (t.p < 0 || t.p !== t.best || t.cost >= .8) return null;
    const lost = gap(v, look, t.p), f = C.facts(v, t.p), now = chance(v, look);
    if (lost < ONLY - 1) return null;
    if (given(v, t.p) > (look.hidden ? 0 : 1) && now > .4) return 'brilliant';
    if (f.took.length || f.saved.length) return null;
    if (look.hidden && now > .4) return 'brilliant';
    return lost >= ONLY && now > .3 ? 'great' : null;
  }

  function one(views, looks, turns, i) {
    const t = turns[i];
    if (t.grade === 'missed' || (t.best < 0 && t.cost < 3)) return null;
    return special(views[i], t, looks[i]) || BY_GRADE[t.grade] || null;
  }
  const all = (views, looks, turns) => turns.map((t, i) => one(views, looks, turns, i));

  // The move a player got most right: a brilliant or great one, or the best move that beat the others by most
  function proudest(list, views, looks, turns, who) {
    const beat = i => Math.min(50, gap(views[i], looks[i], turns[i].p)), rank = i => ({ brilliant: 200, great: 100, best: 0 })[list[i]] + beat(i);
    return turns.map((t, i) => i).filter(i => turns[i].player === who && ['brilliant', 'great', 'best'].includes(list[i]) && turns[i].p >= 0 && beat(i) >= 1).sort((a, b) => rank(b) - rank(a))[0];
  }

  // How close a player's moves were to the best, 0 to 100. Moves when nothing was left to gain do not count
  function accuracy(views, turns, who) {
    const l = turns.filter(t => t.player === who && t.best >= 0).map(t => 100 * Math.exp(-Math.max(0, t.cost - .4) / 12));
    return l.length < K.ENOUGH ? null : Math.round(l.reduce((a, b) => a + b, 0) / l.length);
  }
  const bird = (list, views, looks, turns, who, result) => K.bird(list.filter((n, i) => turns[i].player === who), { won: result.winner === who, low: Math.min(...turns.flatMap((t, i) => t.player === who ? [chance(views[i], looks[i])] : [])), beaten: .05, quick: 20, long: 42, many: 5 });

  return { QUICK, hides, given, gap, chance, special, one, all, proudest, accuracy, bird };
})();

if (typeof module !== 'undefined') module.exports = names;
