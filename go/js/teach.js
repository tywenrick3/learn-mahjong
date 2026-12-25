// teach.js — the lesson that covers a mistake, for the review. It looks at the same facts as
// coach.trouble, in much the same order, and is null unless one lesson clearly fits.

const teach = (() => {
  const node = typeof module !== 'undefined', G = node ? require('./rules.js') : go, C = node ? require('./coach.js') : coach;
  // Their numbers in lessons.js. test/teach.test.js checks them
  const LESSONS = { 'Capturing': 3, 'Joining and cutting': 6, 'Chasing a stone': 9, 'Catching without touching': 10, 'Shapes that live and die': 12, 'The first ten moves': 14, 'Which move matters most': 15, 'Is it really over?': 16 };

  // The empty points joined to p, if stones of only one colour stand around them, as { colour, points }
  function room(board, p, size) {
    const seen = new Set([p]), around = new Set(), l = [p];
    for (const q of l) for (const n of G.sides(size)[q]) if (board[n]) around.add(board[n]); else if (!seen.has(n)) { seen.add(n); l.push(n); }
    return around.size === 1 ? { colour: [...around][0], points: l.length } : null;
  }

  const near = (a, b, size) => Math.abs(a % size - b % size) <= 2 && Math.abs(Math.floor(a / size) - Math.floor(b / size)) <= 2;

  // v is what the player saw, p their move (-1 for a pass), best the better one, before and after KataGo's looks
  function lesson(v, p, best, before, after) {
    if (p < 0) return 'Is it really over?';
    if (best < 0) return null;
    const { size, board } = v, c = G.colourOf(v, v.me), k = c === 1 ? 1 : -1, was = before.own.map(o => o * k), now = after.own.map(o => o * k), f = C.facts(v, p), b = C.facts(v, best);
    const mean = (own, g) => g.reduce((n, s) => n + own[s], 0) / g.length, seen = new Set(), groups = [];
    board.forEach((x, q) => { if (x && !seen.has(q)) { const g = G.group(board, q, size); g.stones.forEach(s => seen.add(s)); groups.push({ ...g, mine: x === c }); } });
    const large = (x, y) => y.stones.length - x.stones.length;
    const lost = groups.filter(g => g.mine && mean(was, g.stones) > .3 && mean(now, g.stones) < -.45).sort(large)[0], freed = groups.filter(g => !g.mine && f.board[g.stones[0]] && mean(was, g.stones) > .4 && mean(now, g.stones) < -.3).sort(large)[0];

    if (f.room === 1 && !f.took.length) return 'Capturing'; // it can be taken at once
    if (b.took.length && !f.took.length && (freed || lost)) return 'Capturing';
    if (lost && b.saved.some(s => lost.stones.includes(s))) return 'Capturing';
    const eyes = (lost || freed) && room(board, best, size);
    if (eyes && eyes.points >= 3 && eyes.points <= 6 && eyes.colour === (lost ? c : 3 - c)) return 'Shapes that live and die';
    if ((lost || freed) && (b.joined || b.apart.length > 1)) return 'Joining and cutting';
    if (freed && !lost && freed.stones.length <= 3) {
      if (b.pressed.includes(freed.stones[0])) return 'Chasing a stone';
      if (freed.free.length <= 3 && !freed.free.includes(best) && freed.stones.some(s => near(s, best, size))) return 'Catching without touching';
    }
    if (lost) return 'Which move matters most'; // groups in danger first
    if (freed) return null;
    const open = before.own.filter(o => Math.abs(o) < .6).length;
    if (v.moves.length < 12) return 'The first ten moves';
    if (open <= size) return 'Is it really over?'; // only the borders are left
    return C.where(p, size) !== C.where(best, size) || Math.abs(was[p]) > .8 ? 'Which move matters most' : null;
  }

  return { LESSONS, lesson };
})();

if (typeof module !== 'undefined') module.exports = teach;
