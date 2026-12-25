// teach.js — the lesson that covers a mistake, for the review. It follows what the coach
// says about the better choice (talk.js), and is null unless one lesson clearly fits.

const teach = (() => {
  const node = typeof module !== 'undefined', C = node ? require('./rules.js') : crib, K = node ? require('./coach.js') : coach;
  // Their numbers in lessons.js. test/teach.test.js checks them
  const LESSONS = { 'Throwing to the crib': 5, 'Playing to 31': 6, 'What to lead': 8, 'Traps': 9, 'Which two to throw': 10, 'Playing to the score': 12 };
  const { rank, value } = C;

  // v is what the player saw, t the choice as analysis.js weighed it, rated every choice, words talk.js
  function lesson(v, t, rated, words) {
    const { best, mine } = t, throwing = v.phase === 'discard';
    // the score was the reason, and not the points
    const most = [...rated].sort((a, b) => throwing ? b.worth - a.worth : b.net - a.net)[0];
    if ((throwing ? most.worth - best.worth >= .1 : most.net - best.net > .15) && words.byScore(v, best, most)) return 'Playing to the score';
    if (throwing) return v.dealer !== v.me && mine.crib - best.crib > 1 && mine.a.cards.some(c => rank(c) === 4) && !best.a.cards.some(c => rank(c) === 4) ? 'Throwing to the crib' : 'Which two to throw';

    const theirs = v.hands[1 - v.me].length, n = C.sum(v.pile.map(p => value(p.card))), all = K.plays(v), of = m => all.find(p => p.card === m.a.card), [b, m] = [of(best), of(mine)];
    if (b.now >= words.need(v) && m.now < words.need(v)) return 'Playing to the score';
    if (b.now > m.now) return b.now >= 6 ? 'Traps' : 'Playing to 31'; // three of a kind answers their pair
    if (!theirs || b.now < m.now) return null;
    const pair = c => v.hands[v.me].filter(x => rank(x) === rank(c)).length > 1, [bc, mc] = [best.a.card, mine.a.card];
    if (!v.pile.length) return m.risk > b.risk && (rank(mc) === 4 || (value(bc) < 5 && value(mc) > 4)) || (pair(bc) && !pair(mc)) ? 'What to lead' : null;
    return m.risk > b.risk && [5, 21].includes(n + value(mc)) && ![5, 21].includes(n + value(bc)) ? 'Traps' : null;
  }

  return { LESSONS, lesson };
})();

if (typeof module !== 'undefined') module.exports = teach;
