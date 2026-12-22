// Run from the project folder:  node go/test/rules.test.js
const G = require('../js/rules.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { if (failures++ < 15) console.log('FAIL:', msg); } };
const at = t => G.point(t, 9), play = (s, ...moves) => moves.map(m => G.act(s, s.turn, m === 'pass' ? { type: 'pass' } : { type: 'play', p: at(m) }));
const on = (s, t) => s.board[at(t)];

assert(at('A9') === 0 && at('J1') === 80 && at('E5') === 40 && G.name(40, 9) === 'E5' && G.name(-1, 9) === 'pass', 'points have the usual names, without an I');
for (let p = 0; p < 81; p++) assert(at(G.name(p, 9)) === p, 'names go both ways');

let s = G.start();
play(s, 'E5', 'E6', 'A1', 'D5', 'A2', 'F5', 'A3', 'E4');
assert(on(s, 'E5') === 0 && s.took[1] === 1, 'a stone with no free side is taken');
s = G.start();
play(s, 'A1', 'A2', 'J9', 'B1');
assert(on(s, 'A1') === 0, 'in the corner two stones are enough');
assert(G.closed(s, at('A1')) === 'room' && !G.act(s, 0, { type: 'play', p: at('A1') }), 'you may not play where you would have no room');
s = G.start();
play(s, 'B1', 'A2', 'C2', 'B2', 'D9', 'J9', 'E9', 'J8');
assert(on(s, 'B1') === 1, 'still there');
s = G.start(); // a stone with no room of its own may be played when it takes
play(s, 'A2', 'A3', 'B1', 'B2', 'J9', 'C1');
assert(play(s, 'J8', 'A1')[1] && on(s, 'A1') === 2 && on(s, 'A2') === 0 && on(s, 'B1') === 0 && s.took[1] === 2, 'taking makes room, and two groups can go at once');
s = G.start(); // ko
play(s, 'D5', 'E5', 'E6', 'F6', 'E4', 'F4', 'A9', 'G5');
assert(play(s, 'F5')[0] && on(s, 'E5') === 0, 'black takes the ko');
assert(G.closed(s, at('E5')) === 'again' && G.view(s, 1).again.includes(at('E5')), 'white may not take straight back');
play(s, 'J1', 'J9');
assert(G.closed(s, at('E5')) === null, 'but may after playing somewhere else');

s = G.start(); // a wall down the middle: black has A to D, white F to J, E is black's wall
for (let r = 9; r > 0; r--) play(s, `E${r}`, `F${r}`);
play(s, 'pass');
assert(s.phase === 'play', 'one pass is not the end');
play(s, 'pass');
assert(s.phase === 'count' && G.waiting(s).length === 2, 'two are');
assert(!G.act(s, 0, { type: 'agree' }) && !G.act(s, 0, { type: 'suggest', dead: [0] }), 'nothing to agree to yet, and an empty point cannot be dead');
assert(G.act(s, 1, { type: 'suggest', dead: [] }) && G.act(s, 1, { type: 'agree' }) && G.act(s, 0, { type: 'agree' }), 'both agree');
assert(s.phase === 'over' && s.result.points[0] === 45 && s.result.points[1] === 36 && s.result.winner === 0 && s.result.by === 2.5, 'five columns against four and komi');

s = G.start(); // the same with a white stone lost in black's side
play(s, 'E9', 'B5');
for (let r = 8; r > 0; r--) play(s, `E${r}`, `F${r}`);
play(s, 'A1', 'F9', 'pass', 'pass');
G.act(s, 0, { type: 'suggest', dead: [] });
assert(G.count(s.board, [], 9).points[1] === 10 && G.count(s.board, [at('B5')], 9).points[1] === 45, 'a dead stone changes who owns the area');
G.act(s, 1, { type: 'agree' });
assert(G.act(s, 0, { type: 'mark', p: at('B5') }) && s.dead.length === 1 && !s.agreed[1], 'marking a stone asks both again');
G.act(s, 0, { type: 'mark', p: at('B5') });
assert(!s.dead.length, 'and it can be unmarked');
assert(G.act(s, 1, { type: 'resume' }) && s.phase === 'play' && s.turn === 0, 'or play goes on');
play(s, 'pass'); assert(s.phase === 'play', 'after which it takes two new passes'); play(s, 'pass'); assert(s.phase === 'count', 'to end again');
const undone = G.back(s, 2);
assert(undone.phase === 'play' && JSON.stringify(undone.board) === JSON.stringify(s.board), 'taking back the passes keeps the board');
s = G.start(); play(s, 'E5');
assert(G.act(s, 0, { type: 'resign' }) && s.result.winner === 1 && G.check(G.view(s, 0)), 'you may give up at any time');
assert(G.start(null, 1).turn === 1 && G.colourOf(G.start(null, 1), 1) === 1, 'the other player can have black');

// thousands of random moves: the board always makes sense
let n = 0, kos = 0;
for (let g = 0; g < 150; g++) {
  const s = G.start(null, g % 2, [9, 9, 7, 13][g % 4]), seen = new Set();
  for (let i = 0; i < s.size * s.size * 1.6 && s.phase === 'play'; i++) {
    const v = G.view(s, s.turn), open = v.board.map((c, p) => p).filter(p => !v.board[p] && !v.shut.includes(p));
    if (i % 23 === 0) { assert(G.check(v), 'the view is well shaped'); assert(!G.act(s, 1 - s.turn, { type: 'play', p: open[0] }), 'only the player on turn may play'); }
    kos += v.again.length;
    if (!open.length) { G.act(s, s.turn, { type: 'pass' }); continue; }
    const p = open[Math.floor(Math.random() * open.length)], stones = s.board.filter(Boolean).length, took = s.took[0] + s.took[1];
    assert(G.act(s, s.turn, { type: 'play', p }), 'an open point can be played');
    assert(s.board.filter(Boolean).length === stones + 1 - (s.took[0] + s.took[1] - took), 'stones only leave by being taken');
    assert(s.board.every((c, q) => !c || G.group(s.board, q, s.size).free.length), 'every group has a free side');
    const k = s.board.join(''); assert(!seen.has(k), 'no position comes up twice'); seen.add(k);
    n++;
  }
  const c = G.count(s.board, [], s.size); assert(c.points[0] + c.points[1] + c.points[2] === s.size * s.size, 'every point is counted once');
  const b = G.back(s, 3); assert(b.moves.length === Math.max(0, s.moves.length - 3), `moves can be taken back (${b.moves.length} of ${s.moves.length}, ${s.phase})`);
}
for (const bad of [null, {}, { ...G.view(G.start(), 0), board: ['<img>'] }, { ...G.view(G.start(), 0), size: 40 }, { ...G.view(G.start(), 0), moves: ['x'] }, { ...G.view(G.start(), 0), phase: 'over' }]) assert(!G.check(bad), 'a badly shaped table is refused');
console.log(`${n} random moves, ${kos} kos`);
console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
