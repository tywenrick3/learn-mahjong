// teach.js — the lesson that covers a mistake, for the review. It looks at the same facts as
// coach.compare, in much the same order, and is null unless one lesson clearly fits.

const teach = (() => {
  const node = typeof module !== 'undefined', R = node ? require('./rules.js') : { START_POSITION, flip }, C = node ? require('./coach.js').coach : coach;
  // Their numbers in lessons.js. test/teach.test.js checks them
  const LESSONS = { 'Hitting and safety': 3, 'Playing well': 5, 'Doubling': 7, 'Good first moves': 8, 'A safe place on their side': 9, 'Run, wait or attack?': 10, 'Taking a risk on purpose': 11, 'Bringing them home well': 12 };

  const home = pos => pos.slice(1, 7).filter(n => n >= 2).length; // points held in your home board
  const wall = (f, i, n) => f.runAfter.length >= n && i >= f.runAfter.from && i < f.runAfter.from + f.runAfter.length;

  // The board before the turn, after the best move, and after the one played, all as the player sees them
  function lesson(before, best, played) {
    const b = C.features(before, best), p = C.features(before, played), closed = home(R.flip(before)); // closed: how hard it is to come back in
    if (before.every((n, i) => Math.max(0, n) === Math.max(0, R.START_POSITION[i]))) return 'Good first moves'; // nothing of yours has moved
    if (!b.contactBefore || (!b.outsideBefore && !b.entered)) return 'Bringing them home well';
    if (b.hits > p.hits) return b.costlyAfter >= 8 && b.costlyAfter - p.costlyAfter >= 3 ? 'Taking a risk on purpose' : b.hitPoints.some(i => i <= 6) ? 'Run, wait or attack?' : 'Hitting and safety';
    const extra = p.costlyAfter - b.costlyAfter, gone = p.pointsBroken.filter(i => best[i] >= 2), made = b.pointsMade.filter(i => played[i] < 2);
    if (extra >= 10) return closed >= 4 ? 'Taking a risk on purpose' : 'Hitting and safety';
    if ([...made, ...gone].some(i => i >= 18 && i <= 22)) return 'A safe place on their side';
    if (b.race && !p.race) return 'Run, wait or attack?';
    if (made.some(i => wall(b, i, 4)) || gone.some(i => i <= 9 && wall(b, i, 3))) return 'Playing well';
    if (made.some(i => i <= 8 && i >= 4)) return b.costlyAfter - p.costlyAfter >= 5 ? 'Taking a risk on purpose' : 'Hitting and safety';
    if (extra >= 4) return closed >= 4 ? 'Taking a risk on purpose' : 'Hitting and safety';
    if (b.backAfter !== p.backAfter && Math.abs(b.lead) >= 8 && b.backAfter < p.backAfter === b.lead > 0) return 'Run, wait or attack?'; // ahead, so run, or behind, so wait
    return extra <= -6 ? 'Taking a risk on purpose' : null;
  }

  return { LESSONS, lesson };
})();

if (typeof module !== 'undefined') module.exports = teach;
