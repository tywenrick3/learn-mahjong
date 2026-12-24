// names.js — what a review calls each turn of backgammon, how accurate a game was, and the
// bird that game was like. It works from the turns in analysis.js, in points. No DOM here.
//
//   Brilliant  the only good move, one a simple player passes over, that leaves a checker to be hit on purpose
//   Great      the only good move, where a simple player would have gone wrong
//   Best, Good, Slip, Mistake, Blunder   by the points given away, see coach.gradeOf
//   A turn with only one way to play it has no name. Doubles are looked at on their own.

const names = (() => {
  const node = typeof module !== 'undefined', C = node ? require('./coach.js').coach : coach, Q = node ? require('./quick.js').quick : quick, K = node ? require('../../js/gamecard.js') : gamecard;
  const R = node ? require('./rules.js') : { applyStep };
  const BY_GRADE = { best: 'good', fine: 'slip', mistake: 'mistake', blunder: 'blunder' };
  const ONLY = .12; // points the next best move has to give away
  const RISK = 11, MORE = 6; // rolls out of 36 that hit, and how many more than after the simple move, for a checker to be left there on purpose

  // What a player who only looks one turn ahead would do with this roll (quick.js)
  const simple = r => Q.turn(r.before, r.dice).reduce((p, s) => R.applyStep(p, s), r.before);

  function one(r, t) {
    if (t.grade === 'forced') return null;
    if (t.position.join() !== r.after.join()) return BY_GRADE[C.gradeOf(t.cost)];
    if (!(t.gap >= ONLY) || t.played.win < .1 || t.next > .9) return 'best';
    const easy = simple(r), risk = C.shots(r.after);
    if (easy.join() === t.position.join()) return 'best';
    return risk >= RISK && risk >= C.shots(easy) + MORE ? 'brilliant' : 'great';
  }
  const all = (record, turns) => turns.map((t, i) => one(record[i], t));

  // The move a player got most right: a brilliant or great one, or the best move that beat the others by most
  function proudest(list, turns, who) {
    const rank = i => ({ brilliant: 200, great: 100, best: 0 })[list[i]] + turns[i].gap;
    return turns.map((t, i) => i).filter(i => turns[i].player === who && ['brilliant', 'great', 'best'].includes(list[i]) && turns[i].gap >= .02).sort((a, b) => rank(b) - rank(a))[0];
  }

  // How close a player's moves were to the best, 0 to 100. Turns with nothing to choose do not count
  function accuracy(turns, who) {
    const l = turns.filter(t => t.player === who && t.grade !== 'forced').map(t => 100 * Math.exp(-t.cost * 8));
    return l.length < K.ENOUGH ? null : Math.round(l.reduce((a, b) => a + b, 0) / l.length);
  }
  const bird = (list, turns, who, result) => K.bird(list.filter((n, i) => turns[i].player === who), { won: result.winner === who, low: Math.min(...turns.filter(t => t.player === who).map(t => t.before.win)), beaten: .2, quick: 21, long: 42, many: 5 });

  return { simple, one, all, proudest, accuracy, bird };
})();

if (typeof module !== 'undefined') module.exports = names;
