// rules.js — Go for two. Any board from 5x5 to 19x19; the game starts on 9x9.
//
// Seats are 0 and 1; s.black says which of them has the black stones. A point is
// a number, row by row from the top left. On the board 0 is empty, 1 black, 2 white.
// Scoring is by area: your stones on the board and the points only they surround.
// White gets KOMI points for going second. A stone may not kill its own group, and
// no position may come up twice.
//
// In the capture game (goal: 'capture') the first player to take anything wins, however much
// it is. Nobody may pass, so the board fills up until somebody has to give way, and a player
// with nowhere left to play loses. Nothing is counted.

const go = (() => {
  const KOMI = 6.5, LETTERS = 'ABCDEFGHJKLMNOPQRST';
  const near = {}; // neighbours, worked out once for each size
  const sides = size => near[size] || (near[size] = Array.from({ length: size * size }, (_, p) => {
    const x = p % size, l = [];
    if (x) l.push(p - 1);
    if (x < size - 1) l.push(p + 1);
    if (p >= size) l.push(p - size);
    if (p < size * (size - 1)) l.push(p + size);
    return l;
  }));

  const name = (p, size) => p < 0 ? 'pass' : LETTERS[p % size] + (size - Math.floor(p / size));
  const point = (text, size) => text === 'pass' ? -1 : LETTERS.indexOf(text[0]) + (size - Number(text.slice(1))) * size;

  // The stones joined to the one at p, and the empty points beside them
  function group(board, p, size) {
    const colour = board[p], stones = new Set([p]), free = new Set(), todo = [p];
    while (todo.length) for (const n of sides(size)[todo.pop()]) {
      if (!board[n]) free.add(n);
      else if (board[n] === colour && !stones.has(n)) { stones.add(n); todo.push(n); }
    }
    return { stones: [...stones], free: [...free] };
  }

  // Put a stone down: the new board and what it takes, or null if its group would have no room
  function put(board, p, colour, size) {
    if (!Number.isInteger(p) || p < 0 || p >= board.length || board[p]) return null;
    const b = [...board], took = [];
    b[p] = colour;
    for (const n of sides(size)[p]) if (b[n] === 3 - colour) {
      const g = group(b, n, size);
      if (!g.free.length) for (const s of g.stones) { b[s] = 0; took.push(s); }
    }
    return group(b, p, size).free.length ? { board: b, took } : null;
  }

  const colourOf = (s, seat) => seat === s.black ? 1 : 2;
  const key = board => board.join('');

  // how: a size, or { size, goal }
  function start(random, first = 0, how = 9) {
    const { size = 9, goal } = typeof how === 'object' ? how : { size: how };
    return { ...(goal && { goal }), size, black: first, turn: first, phase: 'play', board: Array(size * size).fill(0), seen: [], moves: [], took: [0, 0], dead: [], suggested: false, agreed: [false, false], resumed: 0, result: null };
  }

  // Why a point is closed to the player on turn: 'full', 'room' (no free space) or 'again' (repeats a position)
  function closed(s, p) {
    if (s.board[p]) return 'full';
    const r = put(s.board, p, colourOf(s, s.turn), s.size);
    return !r ? 'room' : s.seen.includes(key(r.board)) ? 'again' : null;
  }

  function act(s, seat, a, emit = () => {}) {
    if (!a || s.phase === 'over' || (seat !== 0 && seat !== 1)) return false;
    if (a.type === 'resign') {
      s.result = { why: 'resign', winner: 1 - seat, by: 0, points: null };
      s.phase = 'over';
      emit({ type: 'resign', seat });
      return true;
    }
    if (s.phase === 'play') {
      if (seat !== s.turn) return false;
      if (a.type === 'pass') {
        if (s.goal) return false;
        const both = s.moves.length > s.resumed && s.moves[s.moves.length - 1] === -1;
        s.moves.push(-1);
        s.turn = 1 - s.turn;
        if (both) Object.assign(s, { phase: 'count', dead: [], suggested: false, agreed: [false, false] });
        emit({ type: 'pass', seat, both });
        return true;
      }
      if (a.type !== 'play' || !Number.isInteger(a.p) || a.p < 0 || a.p >= s.board.length || closed(s, a.p)) return false;
      const r = put(s.board, a.p, colourOf(s, seat), s.size);
      s.seen.push(key(s.board));
      s.board = r.board;
      s.took[seat] += r.took.length;
      s.moves.push(a.p);
      s.turn = 1 - s.turn;
      const stuck = s.goal && !r.took.length && s.board.every((c, p) => closed(s, p));
      if (s.goal && (r.took.length || stuck)) {
        s.result = { why: stuck ? 'stuck' : 'capture', winner: seat, by: r.took.length, points: null, took: r.took };
        s.phase = 'over';
      }
      emit({ type: 'play', seat, p: a.p, took: r.took });
      return true;
    }
    // Both have passed: agree which stones could not have been saved, then count
    if (a.type === 'resume') {
      Object.assign(s, { phase: 'play', dead: [], suggested: false, agreed: [false, false] });
      s.resumed = s.moves.length; // two new passes are needed
      emit({ type: 'resume', seat });
      return true;
    }
    if (a.type === 'suggest') {
      if (s.suggested || !stones(a.dead, s)) return false;
      s.dead = whole(a.dead, s);
      s.suggested = true;
      emit({ type: 'suggest' });
      return true;
    }
    if (a.type === 'mark') { // a group changes between alive and captured, and both must agree again
      if (!Number.isInteger(a.p) || !s.board[a.p]) return false;
      const g = group(s.board, a.p, s.size).stones, was = s.dead.includes(a.p);
      s.dead = was ? s.dead.filter(p => !g.includes(p)) : [...s.dead, ...g];
      s.suggested = true;
      s.agreed = [false, false];
      emit({ type: 'mark', seat, p: a.p });
      return true;
    }
    if (a.type !== 'agree' || !s.suggested || s.agreed[seat]) return false;
    s.agreed[seat] = true;
    if (s.agreed[0] && s.agreed[1]) {
      const c = count(s.board, s.dead, s.size), black = c.points[1], white = c.points[2] + KOMI;
      s.result = { why: 'count', winner: black > white ? s.black : 1 - s.black, by: Math.abs(black - white), points: [c.points[1], c.points[2]] };
      s.phase = 'over';
      emit({ type: 'end', seat });
    } else emit({ type: 'agree', seat });
    return true;
  }
  const stones = (l, s) => Array.isArray(l) && l.length <= s.board.length && l.every(p => Number.isInteger(p) && s.board[p] > 0);
  const whole = (l, s) => [...new Set(l.flatMap(p => group(s.board, p, s.size).stones))];

  // Whose is every point, once the dead stones are off: 0 is nobody's
  function count(board, dead, size) {
    const b = board.map((c, p) => dead.includes(p) ? 0 : c), owner = [...b], done = new Set();
    b.forEach((c, p) => {
      if (c || done.has(p)) return;
      const area = [p], edge = new Set();
      done.add(p);
      for (let i = 0; i < area.length; i++) for (const n of sides(size)[area[i]]) {
        if (b[n]) edge.add(b[n]); else if (!done.has(n)) { done.add(n); area.push(n); }
      }
      if (edge.size === 1) for (const a of area) owner[a] = [...edge][0];
    });
    return { owner, points: [0, 1, 2].map(c => owner.filter(o => o === c).length) };
  }

  // The same game with its last n moves taken back
  function back(s, n) {
    const t = start(null, s.black, { size: s.size, goal: s.goal });
    for (const p of s.moves.slice(0, Math.max(0, s.moves.length - n))) {
      if (t.phase === 'count') act(t, t.turn, { type: 'resume' });
      act(t, t.turn, p < 0 ? { type: 'pass' } : { type: 'play', p });
    }
    if (n && t.phase === 'count') act(t, t.turn, { type: 'resume' }); // passes from before play was resumed
    return t;
  }

  const over = s => s.phase === 'over';
  const winner = s => s.result ? s.result.winner : null;
  const waiting = s => s.phase === 'play' ? [s.turn] : s.phase === 'count' ? [0, 1].filter(i => !s.agreed[i]) : [];

  // Nothing is hidden in Go, so both players see the same
  function view(s, seat) {
    const shut = s.phase === 'play' ? s.board.map((c, p) => p).filter(p => !s.board[p] && closed(s, p)) : [];
    return { ...(s.goal && { goal: s.goal }), me: seat, size: s.size, black: s.black, turn: s.turn, phase: s.phase, board: [...s.board], moves: [...s.moves], took: [...s.took], dead: [...s.dead], suggested: s.suggested, agreed: [...s.agreed],
      shut, again: shut.filter(p => closed(s, p) === 'again'), result: s.result, winner: winner(s), waiting: waiting(s) };
  }

  // Is this picture of the table, which may come from another browser, well shaped?
  function check(v) {
    if (!v || typeof v !== 'object') return false;
    const seat = x => x === 0 || x === 1, all = v.size * v.size, spot = p => Number.isInteger(p) && p >= 0 && p < all;
    const list = (l, ok, max) => Array.isArray(l) && l.length <= max && l.every(ok), n = x => Number.isInteger(x) && x >= 0 && x < 2000;
    if (!Number.isInteger(v.size) || v.size < 5 || v.size > 19 || !seat(v.me) || !seat(v.black) || !seat(v.turn) || !['play', 'count', 'over'].includes(v.phase)) return false;
    if (!list(v.board, c => c === 0 || c === 1 || c === 2, all) || v.board.length !== all || !list(v.moves, p => p === -1 || spot(p), 2000)) return false;
    if (!list(v.took, n, 2) || v.took.length !== 2 || ![v.dead, v.shut, v.again].every(l => list(l, spot, all)) || !list(v.waiting, seat, 2)) return false;
    if (typeof v.suggested !== 'boolean' || !list(v.agreed, x => typeof x === 'boolean', 2) || v.agreed.length !== 2 || !(v.winner === null || seat(v.winner))) return false;
    if (v.goal !== undefined && (v.goal !== 'capture' || v.phase === 'count')) return false;
    if (v.phase !== 'over') return v.result === null;
    const r = v.result;
    if (r && v.goal && r.why !== 'resign') return seat(r.winner) && r.points === null && list(r.took, spot, all) && r.by === r.took.length && r.why === (r.by ? 'capture' : 'stuck');
    return Boolean(r) && seat(r.winner) && ['count', 'resign'].includes(r.why) && Number.isFinite(r.by) && (r.why === 'resign' ? r.points === null : list(r.points, n, 2) && r.points.length === 2);
  }

  return { KOMI, LETTERS, sides, name, point, group, put, colourOf, start, act, closed, count, back, over, winner, waiting, view, check };
})();

if (typeof module !== 'undefined') module.exports = go;
