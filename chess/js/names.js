// names.js — what a review calls each move, how accurate a game was, and the bird that game
// was like. It works from the turns in analysis.js. No DOM here.
//
//   Brilliant  gives a piece away on purpose and it works, or is a best move that a quick look misses
//   Great      the only good move, when it was not just taking something back or for nothing
//   Best, Good, Slip, Mistake, Blunder   by the chance of winning given away, see coach.grade
//   A move with no choice, or one the coach got wrong too, has no name.

const names = (() => {
  const node = typeof module !== 'undefined', B = node ? require('./board.js') : board, C = node ? require('./coach.js') : coach;
  const QUICK = 1200; // positions the quick look goes through

  // The coach's answer about a position, small enough to keep, and whether a quick look would
  // have thought little of the best move. ask({ from, moves, options }) gives a look, or a promise of one.
  const LOOK = { nodes: 110000, lines: 2 };
  function look(v, ask) {
    const pack = l => ({ score: l.score, best: l.best.slice(0, 2).map(({ m, score }) => ({ m, score })) }), then = (x, f) => x && x.then ? x.then(f) : f(x), at = (moves, nodes, lines) => ask({ from: v.from, moves, options: { nodes, lines } });
    return then(at(v.moves, LOOK.nodes, LOOK.lines), full => {
      const out = pack(full), [a, b] = out.best, high = s => v.me === v.white ? C.chance(s) : 1 - C.chance(s);
      if (!b || high(a.score) - high(b.score) < .06) return out;
      return then(at(v.moves, QUICK, 1), fast => fast.best[0].m === a.m ? out : then(at([...v.moves, a.m], QUICK, 1), next => high(fast.score) - high(next.score) >= .08 ? { ...out, hidden: true } : out));
    });
  }
  const BY_GRADE = { best: 'best', good: 'good', fine: 'slip', mistake: 'mistake', blunder: 'blunder' };

  // How much more of a piece a move lets the other side win than the safest move would have, in pawns
  function given(p, m) {
    const side = p.turn, left = x => {
      const took = B.kind(x) === B.EP ? 1 : Math.abs(p.b[B.to(x)]);
      p.make(x);
      const worst = C.loose(p, side)[0];
      p.undo();
      return (worst && worst.piece > 1 ? worst.loss : 0) - (took ? C.WORTH[took] : 0);
    };
    const now = left(m);
    return now < 2 ? 0 : now - Math.max(0, Math.min(...p.legal().map(left)));
  }

  // How a best move came to be the best: 'brilliant', 'great' or neither
  function special(v, t, look, past) {
    const [first, second] = look.best;
    if (!second || t.cost > .02) return null;
    const high = s => v.me === v.white ? C.chance(s) : 1 - C.chance(s), had = high(first.score), other = high((t.m === first.m ? second : first).score), p = new B.Position(v.fen), f = C.facts(p, t.m);
    if (f.becomes || f.mate) return null;
    if (t.after >= .45 && other < .9 && given(p, f.m) >= 2) return 'brilliant';
    if (t.m !== first.m) return null;
    const back = past && f.took && B.at(past.slice(2, 4)) === B.at(t.m.slice(2, 4)), free = f.took && f.won > 0;
    if (back || free) return null;
    if (look.hidden && had - other >= .06 && t.after >= .45 && other < .9) return 'brilliant';
    return had - other >= .1 && had >= .35 && !f.wasCheck ? 'great' : null;
  }

  // A name for every turn, or null for a move that gets none
  function one(views, looks, turns, i) {
    const v = views[i], t = turns[i];
    if (v.can.length < 2 || t.grade === 'missed') return null;
    return special(v, t, looks[i], v.moves[i - 1]) || BY_GRADE[t.grade] || null;
  }
  const all = (views, looks, turns) => turns.map((t, i) => one(views, looks, turns, i));

  // The move a player got most right: a brilliant or great one, or the best move that beat the others by most
  function proudest(list, looks, turns, who) {
    const gap = i => { const [a, b] = looks[i].best; return b ? Math.abs(C.chance(a.score) - C.chance(b.score)) : 0; }, rank = i => ({ brilliant: 2, great: 1, best: 0 })[list[i]] + gap(i);
    const l = turns.map((t, i) => i).filter(i => turns[i].player === who && ['brilliant', 'great', 'best'].includes(list[i]) && gap(i) >= .03);
    return l.sort((a, b) => rank(b) - rank(a))[0];
  }
  const NOTED = ['brilliant', 'great', 'best', 'good', 'slip', 'mistake', 'blunder'];
  // How many of each name a player has
  const tally = (list, turns, who) => Object.fromEntries(NOTED.map(n => [n, list.filter((x, i) => x === n && turns[i].player === who).length]));

  // How close a player's moves were to the best, 0 to 100: Lichess's formula for one move, averaged.
  // Moves without a choice do not count. Null when there are too few to say.
  const ENOUGH = 10;
  function accuracy(views, turns, who) {
    const l = turns.filter((t, i) => t.player === who && views[i].can.length > 1).map(t => Math.max(0, Math.min(100, 103.1668 * Math.exp(-4.354 * t.cost) - 3.1669)));
    return l.length < ENOUGH ? null : Math.round(l.reduce((a, b) => a + b, 0) / l.length);
  }

  // The bird this game was like: the first that fits
  function bird(list, turns, who, result) {
    const mine = turns.filter(t => t.player === who), n = tally(list, turns, who), won = result.winner === who;
    if (mine.length < ENOUGH) return null;
    return won && Math.min(...mine.map(t => t.before)) < .2 ? 'swan'
      : n.blunder && n.brilliant + n.great ? 'kingfisher'
      : won && mine.length <= 20 ? 'swallow'
      : mine.length >= 70 ? 'owl'
      : !n.blunder ? (n.mistake ? 'sandpiper' : 'crane')
      : n.blunder < 3 ? 'cormorant' : 'goose';
  }

  return { look, given, special, one, all, proudest, tally, accuracy, bird, NOTED };
})();

if (typeof module !== 'undefined') module.exports = names;
