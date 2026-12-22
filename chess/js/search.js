// search.js — finds good moves by looking ahead. Runs in a worker (brain-worker.js), or in Node.
//
// search.look(from, moves, { nodes, lines, depth }) plays the moves from a position and answers
//   { score, best: [{ m, score, line }], depth }   best first, for whoever is to move
// Scores are hundredths of a pawn from White's side. Beyond MATE - 200 it is checkmate:
// MATE minus the number of single moves until then. The same question always gets the same answer.

const search = (() => {
  const B = typeof module !== 'undefined' ? require('./board.js') : board;
  const { Position, from, to, becomes, kind, write } = B;
  const MATE = 30000, BIG = 32000;
  const WORTH = [0, 100, 320, 335, 500, 950, 0];

  // Where each piece likes to stand, from White's side, a8 first (after Tomasz Michniewski's
  // "simplified evaluation function", which its author gave to everyone)
  const T = {
    1: '0 0 0 0 0 0 0 0 50 50 50 50 50 50 50 50 10 10 20 30 30 20 10 10 5 5 10 25 25 10 5 5 0 0 0 20 20 0 0 0 5 -5 -10 0 0 -10 -5 5 5 10 10 -20 -20 10 10 5 0 0 0 0 0 0 0 0',
    2: '-50 -40 -30 -30 -30 -30 -40 -50 -40 -20 0 0 0 0 -20 -40 -30 0 10 15 15 10 0 -30 -30 5 15 20 20 15 5 -30 -30 0 15 20 20 15 0 -30 -30 5 10 15 15 10 5 -30 -40 -20 0 5 5 0 -20 -40 -50 -40 -30 -30 -30 -30 -40 -50',
    3: '-20 -10 -10 -10 -10 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 10 10 5 0 -10 -10 5 5 10 10 5 5 -10 -10 0 10 10 10 10 0 -10 -10 10 10 10 10 10 10 -10 -10 5 0 0 0 0 5 -10 -20 -10 -10 -10 -10 -10 -10 -20',
    4: '0 0 0 0 0 0 0 0 5 10 10 10 10 10 10 5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 0 0 0 5 5 0 0 0',
    5: '-20 -10 -10 -5 -5 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 5 5 5 0 -10 -5 0 5 5 5 5 0 -5 0 0 5 5 5 5 0 -5 -10 5 5 5 5 5 0 -10 -10 0 5 0 0 0 0 -10 -20 -10 -10 -5 -5 -10 -10 -20',
    6: '-30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -20 -30 -30 -40 -40 -30 -30 -20 -10 -20 -20 -20 -20 -20 -20 -10 20 20 0 0 0 0 20 20 20 30 10 0 0 10 30 20',
    7: '-50 -40 -30 -20 -20 -30 -40 -50 -30 -20 -10 0 0 -10 -20 -30 -30 -10 20 30 30 20 -10 -30 -30 -10 30 40 40 30 -10 -30 -30 -10 30 40 40 30 -10 -30 -30 -10 20 30 30 20 -10 -30 -30 -30 0 0 0 0 -30 -30 -50 -30 -30 -30 -30 -30 -30 -50',
  };
  const SPOT = Array.from({ length: 8 }, () => new Int16Array(128)); // 7 is the king late in the game
  for (const p of Object.keys(T)) T[p].split(' ').forEach((n, s) => { SPOT[p][B.wide(s)] = Number(n); });
  const PASSED = [0, 90, 60, 38, 22, 12, 8, 0], PHASE = [0, 0, 1, 1, 2, 4, 0];
  const wp = new Int8Array(10), bp = new Int8Array(10); // each side's rearmost pawn on every file

  // How things stand, without looking ahead, for the player to move
  function judge(pos) {
    const { b } = pos;
    let sum = 0, late = 0, phase = 0, wb = 0, bb = 0;
    wp.fill(-1); bp.fill(8);
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s];
      if (!p) continue;
      if (p > 0) {
        sum += WORTH[p]; phase += PHASE[p];
        if (p === 6) { sum += 0; late += SPOT[7][s] - SPOT[6][s]; sum += SPOT[6][s]; } else sum += SPOT[p][s];
        if (p === 1) { if (wp[(s & 7) + 1] >= 0) sum -= 12; wp[(s & 7) + 1] = Math.max(wp[(s & 7) + 1], s >> 4); } else if (p === 3) wb++;
      } else {
        const q = -p, f = s ^ 0x70;
        sum -= WORTH[q]; phase += PHASE[q];
        if (q === 6) { late -= SPOT[7][f] - SPOT[6][f]; sum -= SPOT[6][f]; } else sum -= SPOT[q][f];
        if (q === 1) { const x = (s & 7) + 1; if (bp[x] < 8) { sum += 12; } else bp[x] = s >> 4; } else if (q === 3) bb++;
      }
      // room to move for the long-range pieces
      const a = p > 0 ? p : -p;
      if (a === 3 || a === 4) {
        let n = 0;
        for (const d of B.STEP[a]) for (let q = s + d; !(q & 0x88); q += d) { n++; if (b[q]) break; }
        sum += (p > 0 ? 1 : -1) * n * (a === 3 ? 4 : 2);
      }
    }
    if (wb > 1) sum += 30;
    if (bb > 1) sum -= 30;
    const end = Math.max(0, 24 - phase) / 24;
    // pawns: free to run, or with no neighbours. Rooks and kings by open files.
    for (let s = 16; s < 112; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s], x = (s & 7) + 1, y = s >> 4;
      if (p === 1) {
        if (wp[x - 1] < 0 && wp[x + 1] < 0) sum -= 12;
        if (bp[x] >= y && bp[x - 1] >= y && bp[x + 1] >= y) sum += PASSED[y] * (1 + end);
      } else if (p === -1) {
        if (bp[x - 1] > 7 && bp[x + 1] > 7) sum += 12;
        if (wp[x] <= y && wp[x - 1] <= y && wp[x + 1] <= y) sum -= PASSED[7 - y] * (1 + end);
      } else if (p === 4 && wp[x] < 0) sum += bp[x] > 7 ? 20 : 10;
      else if (p === -4 && bp[x] > 7) sum -= wp[x] < 0 ? 20 : 10;
    }
    if (phase > 8) for (const side of [1, -1]) { // pawns in front of the king
      const k = pos.kings[side > 0 ? 0 : 1];
      let holes = 0;
      for (const d of [-17, -16, -15]) { const q = k + d * side; if (q & 0x88) continue; if (b[q] !== side && ((q - 16 * side) & 0x88 || b[q - 16 * side] !== side)) holes++; }
      sum -= side * holes * 14;
    }
    if (phase <= 8 && Math.abs(sum) > 300) { // when ahead late on: drive the king to the edge, and bring your own
      const [w, k] = pos.kings, lone = sum > 0 ? k : w, mid = Math.max(Math.abs((lone & 7) * 2 - 7), Math.abs((lone >> 4) * 2 - 7)), near = Math.max(Math.abs((w & 7) - (k & 7)), Math.abs((w >> 4) - (k >> 4)));
      sum += (sum > 0 ? 1 : -1) * (mid * 7 + (7 - near) * 8);
    }
    return Math.round((sum + late * end) * pos.turn) + 8;
  }

  // ---- looking ahead ----
  const BITS = 18, SIZE = 1 << BITS, names = new Int32Array(SIZE), hints = new Int32Array(SIZE), marks = new Int16Array(SIZE), depths = new Int8Array(SIZE), kinds = new Int8Array(SIZE);
  const history = new Int32Array(13 * 128), killers = new Int32Array(256), line = Array.from({ length: 128 }, () => []);
  let pos, nodes, limit, stop;

  const twice = () => { // has this position been on the board before?
    const { past, lo, hi, half } = pos, n = past.length;
    for (let i = 2; i <= half && i * 7 <= n; i++) { const at = n - i * 7; if (past[at + 5] === lo && past[at + 6] === hi) return true; }
    return false;
  };
  function order(l, first, ply) {
    const { b } = pos, w = new Map();
    for (const m of l) {
      const took = b[to(m)], p = b[from(m)];
      w.set(m, m === first ? 1e9 : took || kind(m) === B.EP ? 1e8 + WORTH[Math.abs(took) || 1] * 16 - WORTH[Math.abs(p)] : becomes(m) === 5 ? 9e7 : m === killers[ply * 2] ? 8e7 : m === killers[ply * 2 + 1] ? 7e7 : history[(p + 6) * 128 + to(m)]);
    }
    return l.sort((x, y) => w.get(y) - w.get(x));
  }

  // Only captures, until things are quiet
  function calm(alpha, beta, ply) {
    if (++nodes > limit) { stop = true; return 0; }
    const check = pos.check(), now = check ? -BIG : judge(pos);
    if (ply > 100) return judge(pos);
    let best = check ? -MATE + ply : now, any = false;
    if (!check) { if (now >= beta) return now; if (now > alpha) alpha = now; }
    for (const m of order(pos.moves(!check), 0, ply)) {
      if (!check && now + WORTH[Math.abs(pos.b[to(m)]) || 1] + (becomes(m) ? 850 : 0) + 120 < alpha) continue;
      if (!check && losing(m)) continue;
      if (!pos.make(m)) { pos.undo(); continue; }
      any = true;
      const x = -calm(-beta, -alpha, ply + 1);
      pos.undo();
      if (stop) return 0;
      if (x > best) { best = x; if (x > alpha) alpha = x; if (x >= beta) break; }
    }
    return check && !any ? -MATE + ply : best;
  }
  // A big piece takes a small one that a pawn guards
  function losing(m) {
    const { b, turn } = pos, z = to(m), p = Math.abs(b[from(m)]), t = Math.abs(b[z]);
    if (!t || WORTH[p] <= WORTH[t] + 50) return false;
    for (const d of [-17 * turn, -15 * turn]) { const q = z + d; if (!(q & 0x88) && b[q] === -turn) return true; }
    return false;
  }

  function deep(depth, alpha, beta, ply, quiet = true) {
    line[ply].length = 0;
    if (ply && (pos.half >= 100 || twice() || pos.half > 1 && pos.bare())) return 0;
    const check = pos.check();
    if (check) depth++;
    if (depth <= 0 || ply > 90) return calm(alpha, beta, ply);
    if (++nodes > limit) { stop = true; return 0; }
    const wide = beta - alpha > 1, i = pos.lo & SIZE - 1;
    let hint = 0;
    if (names[i] === pos.hi && kinds[i]) {
      hint = hints[i];
      if (!wide && depths[i] >= depth) {
        const m = marks[i], x = m > MATE - 300 ? m - ply : m < 300 - MATE ? m + ply : m;
        if (kinds[i] === 3 || (kinds[i] === 1 && x >= beta) || (kinds[i] === 2 && x <= alpha)) return x;
      }
    }
    const now = check ? 0 : judge(pos);
    if (!wide && !check && depth < 4 && now - 110 * depth >= beta && beta > -MATE + 300) return now;
    if (!wide && !check && quiet && depth > 2 && now >= beta && pos.b.some((p, s) => !(s & 0x88) && p * pos.turn > 1 && p * pos.turn < 6)) { // would even doing nothing be good enough?
      pos.pass();
      const x = -deep(depth - 3, -beta, -beta + 1, ply + 1, false);
      pos.unpass();
      if (stop) return 0;
      if (x >= beta) return x > MATE - 300 ? beta : x;
    }
    let best = -BIG, top = 0, n = 0;
    const was = alpha;
    for (const m of order(pos.moves(), hint, ply)) {
      const loud = pos.b[to(m)] || becomes(m) || kind(m) === B.EP, p = pos.b[from(m)];
      if (!pos.make(m)) { pos.undo(); continue; }
      n++;
      let x;
      if (n === 1) x = -deep(depth - 1, -beta, -alpha, ply + 1);
      else {
        const less = depth > 2 && n > 3 && !loud && !check && !pos.check() ? 1 + (n > 10) + (depth > 6) : 0;
        x = -deep(depth - 1 - less, -alpha - 1, -alpha, ply + 1);
        if (less && x > alpha && !stop) x = -deep(depth - 1, -alpha - 1, -alpha, ply + 1);
        if (x > alpha && x < beta && !stop) x = -deep(depth - 1, -beta, -alpha, ply + 1);
      }
      pos.undo();
      if (stop) return 0;
      if (x > best) {
        best = x; top = m;
        if (x > alpha) { alpha = x; line[ply] = [m, ...line[ply + 1]]; }
        if (x >= beta) {
          if (!loud) { if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; } history[(p + 6) * 128 + to(m)] += depth * depth; }
          break;
        }
      }
    }
    if (!n) return check ? -MATE + ply : 0;
    names[i] = pos.hi; hints[i] = top; depths[i] = depth;
    marks[i] = best > MATE - 300 ? best + ply : best < 300 - MATE ? best - ply : best;
    kinds[i] = best >= beta ? 1 : best > was ? 3 : 2;
    return best;
  }

  function look(start, moves = [], { nodes: most = 150000, lines = 3, depth: far = 24 } = {}) {
    pos = new Position(start);
    for (const text of moves) { const m = pos.read(text); if (!m) throw new Error(`no such move: ${text}`); pos.make(m); }
    kinds.fill(0); history.fill(0); killers.fill(0);
    nodes = 0; stop = false;
    const legal = pos.legal(), side = pos.turn;
    if (!legal.length) return { score: pos.check() ? -side * MATE : 0, best: [], depth: 0 };
    limit = Infinity; // the first look always finishes
    let list = legal.map(m => ({ m, x: -BIG, line: [m] })), reached = 0;
    for (let depth = 1; depth <= far; depth++) {
      const next = [], count = Math.min(lines, legal.length);
      for (let k = 0; k < count && !stop; k++) { // the best, then the best of the rest, and so on
        let alpha = -BIG, top = null;
        for (const it of list) {
          if (next.some(x => x.m === it.m)) continue;
          pos.make(it.m);
          let x = top ? -deep(depth - 1, -alpha - 1, -alpha, 1) : -deep(depth - 1, -BIG, BIG, 1);
          if (top && x > alpha && !stop) x = -deep(depth - 1, -BIG, -alpha, 1);
          pos.undo();
          if (stop) break;
          if (!top || x > alpha) { alpha = x; top = { m: it.m, x, line: [it.m, ...line[1]] }; }
        }
        if (top && !stop) next.push(top);
      }
      if (next.length === count || (next.length && !reached)) { list = [...next, ...list.filter(a => !next.some(b => b.m === a.m))]; list.sort((a, b) => (next.includes(b) ? b.x : -BIG) - (next.includes(a) ? a.x : -BIG)); reached = depth; list.known = next.length; }
      if (stop || nodes > most * .6 || legal.length === 1 && depth > 5 || Math.abs(list[0].x) > MATE - depth) break;
      limit = most;
    }
    const best = list.slice(0, Math.min(lines, legal.length)).map(({ m, x, line: l }) => ({ m: write(m), score: x * side, line: l.map(write) }));
    return { score: best[0].score, best, depth: reached };
  }

  return { look, judge: p => judge(p) * p.turn, MATE, WORTH };
})();

if (typeof module !== 'undefined') module.exports = search;
