// The rules, against the move counts everyone agrees on (chessprogramming.org, "Perft Results").
// Run from the project folder:  node chess/test/rules.test.js
const B = require('../js/board.js'), R = require('../js/rules.js'), { Position } = B;
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const count = (p, d) => { let n = 0; for (const m of p.moves()) { if (p.make(m)) n += d > 1 ? count(p, d - 1) : 1; p.undo(); } return n; };
for (const [fen, ...want] of [
  [B.START, 20, 400, 8902, 197281],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 48, 2039, 97862],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 14, 191, 2812, 43238],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 6, 264, 9467],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 44, 1486, 62379],
]) {
  const p = new Position(fen);
  want.forEach((n, i) => { const got = count(p, i + 1); assert(got === n, `${fen} at ${i + 1}: ${got}, not ${n}`); });
  assert(p.fen() === fen, `unchanged after looking: ${p.fen()}`);
}

const play = (text, fen) => { const s = R.start(null, 0, fen); for (const m of text.split(' ').filter(Boolean)) assert(R.act(s, s.turn, { type: 'move', m }), `${m} is allowed`); return s; };
// names of positions stay right through every kind of move
{
  let r = 7;
  const random = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let g = 0; g < 60; g++) {
    const p = new Position(g % 2 ? 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1' : B.START), s = R.start(null, g & 1, p.fen());
    for (let i = 0; i < 80 && s.phase === 'play'; i++) {
      const l = p.legal(), m = l[Math.floor(random() * l.length)], { piece } = { piece: p.san(m) };
      assert(l.filter(n => p.san(n) === piece).length === 1, `${piece} means one move`);
      R.act(s, s.turn, { type: 'move', m: B.write(m) });
      p.make(m);
      const fresh = new Position(p.fen());
      if (fresh.lo !== p.lo || fresh.hi !== p.hi) { assert(false, `the name of ${p.fen()}`); break; }
    }
    const v = R.view(s, 0), { on, taken } = R.pieces(v);
    assert(v.board.every((c, q) => (on.has(q) ? on.get(q).piece : 0) === c), 'pieces stand where the board says');
    assert(new Set([...on.values(), ...taken].map(x => x.id)).size === on.size + taken.length, 'every piece has its own name');
    if (!(g % 2)) assert(R.check(JSON.parse(JSON.stringify(v))), 'a real table passes');
  }
}
let s = play('f2f3 e7e5 g2g4 d8h4');
assert(s.result.why === 'mate' && s.result.winner === 1 && R.over(s), 'the quickest mate');
assert(!R.act(s, 0, { type: 'move', m: 'a2a3' }), 'nothing after the end');
assert(R.back(s, 2).moves.length === 2 && R.back(s, 2).phase === 'play', 'taken back');
s = play('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8');
assert(s.result && s.result.why === 'repeat' && s.result.winner === null, 'three times the same');
s = play('c1c7', 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1');
assert(s.result.why === 'stalemate', 'no move and no check');
s = play('e4d5', '4k3/8/8/3n4/4K3/8/8/8 w - - 0 1');
assert(s.result.why === 'bare', 'two kings');
s = play('h1h2', '4k3/8/8/8/8/8/4K3/7R w - - 99 80');
assert(s.result.why === 'fifty', 'fifty quiet moves each');
assert(!new Position('4k3/8/8/8/8/2n5/4K3/2N5 w - - 0 1').bare() && new Position('4k1b1/8/8/8/8/3B4/4K3/8 w - - 0 1').bare(), 'what is too little');
s = R.start(null, 1);
assert(s.turn === 1 && !R.act(s, 0, { type: 'move', m: 'e2e4' }) && R.act(s, 1, { type: 'move', m: 'e2e4' }), 'white is seat 1 here');
assert(!R.act(s, 0, { type: 'move', m: 'e7e4' }) && !R.act(s, 0, { type: 'move', m: 5 }), 'nonsense is refused');
assert(R.act(s, 0, { type: 'offer' }) && !R.act(s, 0, { type: 'offer' }) && R.check(R.view(s, 1)), 'a draw offered');
R.act(s, 0, { type: 'move', m: 'e7e5' });
assert(s.offer === 0 && R.act(s, 1, { type: 'move', m: 'g1f3' }) && s.offer === null, 'playing on says no');
R.act(s, 1, { type: 'offer' });
assert(R.act(s, 0, { type: 'offer' }) && s.result.why === 'agreed' && R.check(R.view(s, 1)), 'agreed');
const good = R.view(R.start(null), 1), bad = (k, x) => assert(!R.check({ ...good, [k]: x }), `refuses ${k} ${JSON.stringify(x)}`);
[['me', 2], ['white', 'x'], ['moves', ['e2e5']], ['moves', 'abc'], ['board', good.board.slice(1)], ['fen', '<b>'], ['can', ['<img>']], ['check', 5], ['phase', 'over'], ['winner', 1], ['waiting', [1]], ['from', '8/8/8/8/8/8/8/8 w - - 0 1']].forEach(a => bad(...a));
console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
