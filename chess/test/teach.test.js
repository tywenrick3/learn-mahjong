// The lesson a review points to after a mistake.  node chess/test/teach.test.js
const S = require('../js/search.js'), B = require('../js/board.js'), N = require('../js/names.js'), C = require('../js/coach.js'), T = require('../js/teach.js'), { LESSONS } = require('../js/lessons.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
for (const [title, n] of Object.entries(T.LESSONS)) assert(LESSONS[n - 1] && LESSONS[n - 1].title === title, `lesson ${n} is ${title}`);

// What the review has: the looks as they are kept with a game
const LOOK = { nodes: 20000, lines: 2 };
function about(fen, san, early) {
  const p = new B.Position(fen), m = p.legal().find(x => p.san(x).replace(/[+#]/g, '') === san), v = { fen, from: fen, moves: Array(early ? 8 : 40).fill(''), me: 0, white: p.turn > 0 ? 0 : 1 };
  if (!m) { assert(false, `${san} is a move`); return {}; }
  const text = B.write(m), look = moves => { const l = N.look({ ...v, moves }, o => S.look(o.from, o.moves, { ...o.options, ...LOOK })); return JSON.parse(JSON.stringify(l)); };
  const before = look([]), after = (p.make(m), p.legal().length) ? look([text]) : { score: 0, best: [] };
  // a review kept before the line was there must still open
  const old = l => ({ ...l, best: l.best.map(({ m, score }) => ({ m, score })) });
  for (const [a, b] of [[before, after], [old(before), old(after)]]) try { assert(C.trouble(v, text, a, b), `${san}: something is said`); T.lesson(v, text, a, b); } catch (err) { assert(false, `${san}: ${err.message}`); }
  return T.lesson(v, text, before, after);
}
for (const [want, fen, san, early] of [
  ['Before every move', 'r3kb1r/pppb1ppp/8/1B1nn3/8/2P2P2/PP4PP/RNB1K1NR w KQkq - 2 10', 'Bc4'],
  ['What pieces are worth', 'r5k1/2p2p2/3b1n2/1p1p2p1/pP4P1/P1r4P/6K1/R2R4 w - - 0 37', 'Rxd5'],
  ['Good trades', '1r1qkb1r/1ppb1ppp/p3pn2/Q2p4/8/P1N1PN2/1PP2PPP/R1B1KB1R w KQk - 4 9', 'Nxd5'],
  ['Two things at once', '5r2/p1p1kp1p/6r1/8/1p2nP2/4P2P/PPP1n2P/1K3R2 w - - 0 24', 'a4'],
  ['Checkmates to know', 'r1b2kr1/p1p2pbp/2p5/5pB1/P7/8/1PP1BPPP/3R1RK1 w - - 7 17', 'Rd3'],
  ['Checkmates to know', '7k/4Nppp/pr6/8/5B1P/2r5/6PK/3R4 b - - 4 32', 'a5'],
  ['Check and checkmate', 'k7/8/8/2pP3p/7P/PRK1B1P1/1PP5/4R3 w - c6 0 50', 'Bxc5'],
  ['Starting a game', 'rnb1k1nr/pppp1ppp/8/2b1p3/4P2q/P1N5/1PPP1PPP/R1BQKBNR w KQkq - 0 4', 'h3', true],
  ['Kings and pawns', '8/2pk2p1/p1p5/P4pp1/1P1K4/2P2P1P/7P/8 b - - 0 34', 'f4'],
  [null, 'rnbqkbnr/ppp2p1p/8/1B1pp1p1/3N4/N3P3/PPPP1PPP/R1BQK2R b KQkq - 1 5', 'Nd7'],
]) { const got = about(fen, san, early); assert(got === want, `${san} in ${fen}: ${got}, not ${want}`); }
console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
