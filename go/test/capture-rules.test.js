// The rules of the capture game, over thousands of random games.
// Run from the project folder:  node go/test/capture-rules.test.js
const G = require('../js/rules.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };

// the capture game: the first to take anything wins
{
  let seed = 7;
  const random = () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (seed >>> 0) / 2 ** 32; };
  const ends = { capture: 0, stuck: 0 }, wins = [0, 0];
  let longest = 0;
  for (let n = 0; n < 3000; n++) {
    const s = G.start(random, n % 2, { size: 7, goal: 'capture' }), careful = n % 3; // careful: avoid taking and being taken for as long as possible
    let last = null;
    while (s.phase === 'play') {
      assert(!G.act(s, s.turn, { type: 'pass' }) && !G.act(s, 1 - s.turn, { type: 'play', p: 0 }), 'nobody passes or plays out of turn');
      assert(s.took[0] + s.took[1] === 0 && s.board.filter(Boolean).length === s.moves.length, 'nothing has been taken yet');
      const open = s.board.map((c, p) => p).filter(p => !G.closed(s, p)), c = G.colourOf(s, s.turn);
      const quiet = careful ? open.filter(p => { const r = G.put(s.board, p, c, 7); return !r.took.length && G.group(r.board, p, 7).free.length > 1; }) : [];
      const from = quiet.length ? quiet : open, p = from[Math.floor(random() * from.length)], seat = s.turn;
      assert(G.act(s, seat, { type: 'play', p }, e => { last = { e, v: n % 5 === 0 || s.phase === 'over' ? G.view(s, 0) : null }; }), 'a move can be played');
      if (n % 5 === 0 || s.phase === 'over') assert(G.check(G.view(s, 1)) && G.check(JSON.parse(JSON.stringify(last.v))), 'the picture holds together');
      if (s.phase === 'over') {
        const r = s.result;
        ends[r.why]++; wins[r.winner]++;
        assert(r.winner === seat && last.v.phase === 'over' && r.took.join() === last.e.took.join() && (r.why === 'capture') === r.took.length > 0, 'whoever takes wins, and the last event knows');
        if (r.why === 'stuck') assert(s.board.every((x, q) => x || !G.put(s.board, q, G.colourOf(s, s.turn), 7)), 'stuck means nowhere to play');
        const was = G.back(s, 1);
        assert(was.goal === 'capture' && was.phase === 'play' && was.turn === seat && was.moves.length === s.moves.length - 1, 'the last move can be taken back');
      }
    }
    longest = Math.max(longest, s.moves.length);
    assert(longest <= 49, 'it ends before the board is full');
  }
  assert(ends.capture > 2500 && wins[0] > 900 && wins[1] > 900, `both sides win: ${JSON.stringify([ends, wins, longest])}`);
  const s = G.start(null, 0, { size: 7, goal: 'capture' }), v = G.view(s, 0), over = { ...v, phase: 'over', winner: 0, waiting: [] };
  assert(!G.check({ ...v, goal: 'other' }) && !G.check({ ...v, phase: 'count' }) && !G.check({ ...over, result: { why: 'capture', winner: 0, by: 1, points: null, took: [99] } }) && !G.check({ ...over, result: { why: 'capture', winner: 0, by: 2, points: null, took: [3] } }), 'a wrong picture is refused');
  assert(G.check({ ...over, result: { why: 'resign', winner: 0, by: 0, points: null } }), 'giving up is still allowed');
  assert(!('goal' in G.start()) && G.start().size === 9 && G.start(null, 0, 5).size === 5 && !('goal' in G.view(G.start(), 0)), 'the full game is as it was');
}
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
