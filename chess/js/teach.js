// teach.js — the lesson that covers a mistake, for the review. It follows what the coach
// says is wrong with the move (coach.js), and is null unless one lesson clearly fits.

const teach = (() => {
  const node = typeof module !== 'undefined', B = node ? require('./board.js') : board, C = node ? require('./coach.js') : coach;
  // Their numbers in lessons.js. test/teach.test.js checks them
  const LESSONS = { 'What pieces are worth': 4, 'Check and checkmate': 6, 'Two things at once': 8, 'Starting a game': 9, 'Finishing': 10, 'Before every move': 11, 'Checkmates to know': 13, 'Good trades': 14, 'Making a plan': 15, 'Kings and pawns': 16 };
  const { KING, QUEEN, ROOK, KNIGHT } = B, WORTH = [0, 1, 3, 3, 5, 9, 100];
  const { mated, movesTo } = C;

  // Is the checkmate at the end of these moves one of those in the lessons?
  function pattern(fen, line) {
    const p = new B.Position(fen);
    let last = 0;
    for (const t of line) { last = p.read(t); if (!last) return null; p.make(last); }
    if (!p.check() || p.legal().length) return null;
    const k = p.kings[p.turn > 0 ? 0 : 1], z = B.to(last), piece = Math.abs(p.b[z]), row = k >> 4, close = Math.max(Math.abs(row - (z >> 4)), Math.abs((k & 7) - (z & 7))) === 1;
    const alone = !p.b.some((q, s) => !(s & 0x88) && q * p.turn > 0 && Math.abs(q) !== KING);
    if ([ROOK, QUEEN].includes(piece) && [0, 7].includes(row) && z >> 4 === row) return alone ? 'Finishing' : 'Checkmates to know'; // along the back row
    if (piece === QUEEN && close) return alone ? 'Finishing' : 'Checkmates to know'; // with a helper
    if (piece === KNIGHT) return 'Checkmates to know'; // shut in by its own pieces
    return null;
  }

  // v is what the player saw, m the move, before and after the looks from either side of it
  function lesson(v, text, before, after) {
    const p = new B.Position(v.fen), side = p.turn, f = C.facts(p, text), had = before.best[0], missed = C.facts(p, had.m), reply = after.best[0], early = v.moves.length < 24;
    p.make(f.m);
    const stuck = !p.check() && !p.legal().length;
    p.undo();
    if (!reply) return stuck ? 'Check and checkmate' : null;
    const then = t => { const q = new B.Position(v.fen); q.make(q.read(text)); return t(q); };
    if (mated(after.score) && after.score * side < 0) {
      if (movesTo(after.score) > 1) return null;
      return early && ['f2', 'f7'].includes(reply.m.slice(2, 4)) ? 'Starting a game' : pattern(v.fen, [text, reply.m]) || 'Before every move';
    }
if (mated(had.score) && had.score * side > 0) { const n = movesTo(had.score) * 2 - 1, line = n < 2 ? [had.m] : had.line || []; return n < 4 && line.length >= n ? pattern(v.fen, line.slice(0, n)) : null; }

    const r = then(q => C.facts(q, reply.m)), loses = r.took && r.won > 0, danger = loses || r.fork.length > 1 || f.left.length > 0;
    if (missed.took && missed.won > 0 && had.m !== text && missed.to !== f.to && (!danger || (missed.won >= 3 && !f.left.length))) return missed.risk <= 0 ? 'Before every move' : WORTH[missed.piece] < WORTH[missed.took] ? 'What pieces are worth' : 'Good trades';
    if (loses) return f.took && r.to === f.to ? (WORTH[f.piece] - WORTH[f.took] < 3 && then(q => q.attacked(f.to, side)) ? 'Good trades' : 'What pieces are worth') : 'Before every move';
    if (r.fork.length > 1) return 'Two things at once';
    if (f.left.length) return 'Before every move';
    if (missed.fork.length) return 'Two things at once';
    if (missed.saved.length) return 'Before every move';
    if (!reply.line || C.trouble(v, text, before, after) !== 'It lets them have the easier game.') return null;
    if (missed.castles || (early && missed.wakes)) return 'Starting a game';
    const i = C.idea(p, missed), is = i && i.is;
    return is === 'walk' || (is === 'runner' && C.thin(p)) ? 'Kings and pawns' : is === 'column' ? 'Making a plan' : null;
  }

  return { LESSONS, lesson };
})();

if (typeof module !== 'undefined') module.exports = teach;
