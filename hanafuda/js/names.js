// names.js — what a review calls each choice in hanafuda, how accurate a game was, and
// the bird that game was like. It works from the turns in analysis.js, in chances of winning.
// No DOM here.
//
//   Best       the choice the coach would make, or one that wins just as often
//   Good, Slip, Mistake, Blunder   by the chance of winning given away, see grade() in analysis.js
//   The names stop at Best: nobody sees enough of the cards for one to be brilliant.
//   A turn with nothing to choose, or one in a game already decided, has no name.

const names = (() => {
  const node = typeof module !== 'undefined', A = node ? require('./analysis.js') : analysis, K = node ? require('../../js/gamecard.js') : gamecard;
  const BY_GRADE = { best: 'good', fine: 'slip', mistake: 'mistake', blunder: 'blunder' };
  const LEAST = .001; // a chance too small to tell two choices apart

  const one = t => !t || t.decided ? null : t.grade === 'best' && (t.cost < LEAST || A.same(t.a, t.best.a)) ? 'best' : BY_GRADE[t.grade];
  const all = turns => turns.map(one);
  const chose = (steps, turns, who) => turns.filter((t, i) => t && steps[i].seat === who);

  // The choice a player got most right: the best one that beat the next by most
  function proudest(list, steps, turns, who) {
    return turns.map((t, i) => i).filter(i => list[i] === 'best' && steps[i].seat === who && turns[i].gap >= .01).sort((a, b) => turns[b].gap - turns[a].gap)[0];
  }
  // How many of each, for one player, without the two names this game does not use
  function tally(list, steps, who) {
    const { brilliant, great, ...rest } = K.tally(list, i => steps[i].seat === who);
    return rest;
  }

  // How close a player's choices were to the best, 0 to 100. Those that could change nothing do not count
  function accuracy(steps, turns, who) {
    const l = chose(steps, turns, who).filter(t => !t.decided).map(t => 100 * Math.exp(-t.cost * 20));
    return l.length < K.ENOUGH ? null : Math.round(l.reduce((a, b) => a + b, 0) / l.length);
  }
  // list is the names of this player's own choices
  // A round has about six or seven choices each, so quick and long depend on how many rounds there were
  const bird = (list, steps, turns, who, winner, rounds) => K.bird(list, { won: winner === who, low: Math.min(...chose(steps, turns, who).map(t => t.before)), beaten: .2, quick: 5.7 * rounds, long: 7.3 * rounds });

  return { one, all, chose, proudest, tally, accuracy, bird };
})();

if (typeof module !== 'undefined') module.exports = names;
