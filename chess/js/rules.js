// rules.js — chess for two at a table (js/duel.js). Seats are 0 and 1; s.white says
// which of them has the white pieces. How the pieces move is in board.js.
//
// A game is also over when neither side can win: no move left without check, the same
// position three times, fifty moves each without a capture or a pawn move, or too few pieces.

const chess = (() => {
  const B = typeof module !== 'undefined' ? require('./board.js') : board;
  const { Position } = B;
  const WHY = ['mate', 'stalemate', 'repeat', 'fifty', 'bare', 'agreed', 'resign'];
  const sideOf = (s, seat) => seat === s.white ? 1 : -1;

  const start = (random, first = 0, fen = B.START) => ({ white: first, from: fen, fen, turn: new Position(fen).turn > 0 ? first : 1 - first, phase: 'play', moves: [], keys: [new Position(fen).key()], offer: null, result: null });

  function end(s, why, winner) { s.result = { why, winner }; s.phase = 'over'; s.offer = null; }

  function act(s, seat, a, emit = () => {}) {
    if (!a || s.phase !== 'play' || (seat !== 0 && seat !== 1)) return false;
    if (a.type === 'resign') { end(s, 'resign', 1 - seat); emit({ type: 'resign', seat }); return true; }
    if (a.type === 'offer') { // a draw, when both want one
      if (s.offer === seat) return false;
      if (s.offer === null) { s.offer = seat; emit({ type: 'offer', seat }); } else { end(s, 'agreed', null); emit({ type: 'agree', seat }); }
      return true;
    }
    if (a.type !== 'move' || seat !== s.turn || typeof a.m !== 'string') return false;
    const p = new Position(s.fen), m = p.read(a.m);
    if (!m) return false;
    const san = p.san(m), took = B.kind(m) === B.EP ? B.PAWN : Math.abs(p.b[B.to(m)]);
    p.make(m);
    Object.assign(s, { fen: p.fen(), turn: 1 - s.turn, offer: s.offer === seat ? s.offer : null });
    s.moves.push(a.m);
    s.keys.push(p.key());
    const stuck = !p.legal().length, check = p.check();
    if (stuck) end(s, check ? 'mate' : 'stalemate', check ? seat : null);
    else if (p.bare()) end(s, 'bare', null);
    else if (s.keys.filter(k => k === s.keys[s.keys.length - 1]).length >= 3) end(s, 'repeat', null);
    else if (p.half >= 100) end(s, 'fifty', null);
    emit({ type: 'move', seat, m: a.m, san, took, check });
    return true;
  }

  // The same game with its last n moves taken back
  function back(s, n) {
    const t = start(null, s.white, s.from);
    for (const m of s.moves.slice(0, Math.max(0, s.moves.length - n))) act(t, t.turn, { type: 'move', m });
    return t;
  }

  const over = s => s.phase === 'over', winner = s => s.result ? s.result.winner : null, waiting = s => s.phase === 'play' ? [s.turn] : [];

  // Which piece stands where, by the square it started from, and what has been taken.
  // v needs only from and moves. Pieces keep their name as they move, so the table can show them travelling.
  function pieces(v) {
    const p = new Position(v.from), on = new Map(), taken = [];
    p.squares().forEach((c, q) => { if (c) on.set(q, { id: B.square(q), piece: c }); });
    v.moves.forEach((text, i) => {
      const m = p.read(text), a = B.narrow(B.from(m)), z = B.narrow(B.to(m)), k = B.kind(m), hit = k === B.EP ? z + 8 * p.turn : z, it = on.get(a);
      if (on.has(hit)) { taken.push({ ...on.get(hit), at: i }); on.delete(hit); }
      on.delete(a);
      on.set(z, { ...it, piece: B.becomes(m) ? B.becomes(m) * p.turn : it.piece });
      if (k === B.CASTLE) { const [r, q] = z > a ? [z + 1, z - 1] : [z - 2, z + 1]; on.set(q, on.get(r)); on.delete(r); }
      p.make(m);
    });
    return { on, taken };
  }

  function view(s, seat) {
    const p = new Position(s.fen);
    return { me: seat, white: s.white, turn: s.turn, phase: s.phase, from: s.from, fen: s.fen, board: p.squares(), moves: [...s.moves], can: s.phase === 'play' ? p.legal().map(B.write) : [],
      check: p.check() ? B.narrow(p.kings[p.turn > 0 ? 0 : 1]) : -1, seen: s.keys.filter(k => k === s.keys[s.keys.length - 1]).length, offer: s.offer, result: s.result, winner: winner(s), waiting: waiting(s) };
  }

  // Is this picture of the table, which may come from another browser, a real game?
  // Playing its moves again answers that better than looking at its parts.
  function check(v) {
    if (!v || typeof v !== 'object' || ![0, 1].includes(v.me) || ![0, 1].includes(v.white) || v.from !== B.START || !Array.isArray(v.moves) || v.moves.length > 1200) return false;
    if (![null, 0, 1].includes(v.offer) || !['play', 'over'].includes(v.phase)) return false;
    const s = start(null, v.white);
    for (const m of v.moves) if (!act(s, s.turn, { type: 'move', m })) return false;
    if (v.phase === 'over' && s.phase === 'play') {
      const r = v.result;
      if (!r || !(r.why === 'resign' && [0, 1].includes(r.winner)) && !(r.why === 'agreed' && r.winner === null)) return false;
      end(s, r.why, r.winner);
    } else if (s.phase === 'play') s.offer = v.offer;
    const real = view(s, v.me);
    return Object.keys(real).every(k => JSON.stringify(real[k]) === JSON.stringify(v[k]));
  }

  return { WHY, sideOf, start, act, back, over, winner, waiting, pieces, view, check };
})();

if (typeof module !== 'undefined') module.exports = chess;
