// teach.js — the lesson that covers a mistake, for the review. It weighs the same things as the
// coach (coach.js), and is null unless one lesson clearly fits.

const teach = (() => {
  const node = typeof module !== 'undefined', H = node ? require('./rules.js') : hana, C = node ? require('./coach.js') : coach;
  // Their numbers in lessons.js. test/teach.test.js checks them
  const LESSONS = { 'Making a set': 4, 'Which cards to take first': 7, 'What are they collecting?': 8, 'Counting the months': 9, 'Koi-koi or stop?': 10 };

  // v is what the player saw, best and mine the two choices
  function lesson(v, best, mine) {
    if (v.phase === 'call') return 'Koi-koi or stop?';
    const me = v.taken[v.me], them = v.taken[1 - v.me], views = H.viewing(v);
    const sum = took => H.sets([...me, ...took], views).reduce((n, s) => n + s.points, 0);
    let b, m;
    if (v.phase === 'pick') [b, m] = [best, mine].map(a => {
      const took = [v.pending.card, a.take];
      return { took, gain: C.hopes([...me, ...took], them, views), blocks: -C.hopes(them, [...me, ...took], views), leaves: 0 };
    });
    else [b, m] = [best, mine].map(a => C.detail(v, a));
    if (sum(b.took) > sum(m.took)) return 'Making a set';
    // what the better choice had over the other: more for you, less for them, or a safer table
    const why = [['gain', b.gain - m.gain], ['blocks', .75 * (b.blocks - m.blocks)], ['leaves', .7 * (m.leaves - b.leaves)]].sort((x, y) => y[1] - x[1]);
    if (why[0][1] < .08 || why[0][1] < why[1][1] * 1.3) return null;
    if (why[0][0] === 'gain') return 'Which cards to take first';
    if (why[0][0] === 'leaves' && !b.took.length && C.unseen(v, b.card) < C.unseen(v, m.card)) return 'Counting the months';
    return 'What are they collecting?';
  }

  return { LESSONS, lesson };
})();

if (typeof module !== 'undefined') module.exports = teach;
