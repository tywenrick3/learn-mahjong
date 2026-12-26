// The coach and the computer's levels.  node chess/test/coach.test.js
const B = require('../js/board.js'), R = require('../js/rules.js'), S = require('../js/search.js'), C = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const view = (fen, moves = '') => { const s = R.start(null, 0, fen); for (const m of moves.split(' ').filter(Boolean)) if (!R.act(s, s.turn, { type: 'move', m })) throw new Error(m); return { ...R.view(s, s.turn), s }; };
const look = v => S.look(v.from, v.moves, { nodes: 60000 });
const after = (v, m) => look({ from: v.from, moves: [...v.moves, m] });
const judged = (v, m) => C.judge(v, { type: 'move', m }, look(v), after(v, m));

// the search finds what it should
for (const [fen, m] of [['2rr3k/pp3pp1/1nnqbN1p/3pN3/2pP4/2P3Q1/PPB4P/R4RK1 w - - 0 1', 'g3g6'], ['5rk1/1ppb3p/p1pb4/6q1/3P1p1r/2P1R2P/PP1BQ1P1/5RKN w - - 0 1', 'e3g3'], ['7k/p7/1R5K/6r1/6p1/6P1/8/8 w - - 0 1', 'b6b7'],
  ['3q1rk1/p4pp1/2pb3p/3p4/6Pr/1PNQ4/P1PB1PP1/4RRK1 b - - 0 1', 'd6h2'], ['r4q1k/p2bR1rp/2p2Q1N/5p2/5p2/2P5/PP3PPP/R5K1 w - - 0 1', 'e7f7']]) { const l = S.look(fen, [], { nodes: 150000 }); assert(l.best[0].m === m, `finds ${m}, said ${l.best[0].m}`); }
const again = S.look(B.START, ['e2e4'], { nodes: 20000 });
S.look('8/8/8/4k3/8/8/4P3/4K3 w - - 0 1');
assert(JSON.stringify(again) === JSON.stringify(S.look(B.START, ['e2e4'], { nodes: 20000 })), 'the same answer every time');
assert(S.look('k7/8/1K6/8/8/8/8/2Q5 w - - 0 1').best[0].score === S.MATE - 1, 'mate in one');

// words after a move
let v = view(undefined, 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6');
let j = judged(v, 'f3g5'); assert(!j || j.symbol === '✓', `a normal move passes: ${JSON.stringify(j)}`);
v = view(undefined, 'e2e4 e7e5 d1h5 b8c6 f1c4');
j = judged(v, 'g8f6'); assert(j.symbol === '??' && /checkmate with their next move/.test(j.text), `walks into mate: ${j.text}`);
v = view(undefined, 'e2e4 e7e5 g1f3 b8c6');
j = judged(v, 'f3g5'); assert(j && /queen on d8 can take your knight on g5/.test(j.text), `hangs a knight: ${j && j.text}`);
v = view('4k3/8/8/3n4/4P3/8/8/4K3 w - - 0 1');
j = judged(v, 'e4d5'); assert(j.symbol === '✓' && /takes a knight for nothing/.test(j.text), `takes it: ${j && j.text}`);
v = view('r3k3/8/8/1N6/8/8/5PPP/6K1 w - - 0 1');
j = judged(v, 'b5c7'); assert(j && /attacks their (rook and king|king and rook)/.test(j.text), `a fork: ${j && j.text}`);

const passing = view('3qkb1r/r1pnppp1/pp1p1n1p/3P4/4PB2/P1N4P/1PP2P1P/2RQKB1R b Kk - 0 9');
j = C.trouble(passing, 'c7c5', look(passing), { score: 300, best: [{ m: 'd5c6', score: 300, line: ['d5c6'] }] }); assert(/^Their pawn on d5 can take your pawn on c5/.test(j), `a pawn taken in passing: ${j}`);
const first = (fen, m, score, level = 1) => C.hint(view(fen), { best: [{ m, score }] }, level).text;
assert(/takes something/.test(first('4k3/2p5/2p1P2p/2B2Pp1/6P1/4K2P/8/1q2R3 w - - 0 40', 'e1b1', S.MATE - 9)), 'taking a queen is not a quiet move');
assert(!/wins you something/.test(first('r1b2rk1/1pqp3p/6pn/p3p3/PnQ5/2N1P3/1PP2PPP/2KR1B1R b - - 5 13', 'c7c4', 0)), 'trading queens wins nothing');
assert(!/fair trade/.test(first('2b2rk1/3n1ppp/1p2p3/3p4/1q4n1/3PP3/P2NBP1P/4K2R b K - 1 18', 'g4f2', -100)), 'giving a knight for a pawn is not a fair trade');
assert(!/into the game/.test(first('r4rk1/pppb1ppp/4pn2/3p1n2/3P4/P3P2P/P1P2PP1/R1NQKBR1 w Q - 2 12', 'c1b3', 0, 2)), 'a knight that has moved before');
assert(/stops them giving checkmate/.test(first('6k1/5ppp/8/8/8/8/r4PPP/3R2K1 b - - 0 1', 'h7h6', 0, 2)), 'why a quiet move matters');

// nudges say nothing about where; answers do
const l = look(v), h1 = C.hint(v, l, 1), h2 = C.hint(v, l, 2);
assert(/two things at once/.test(h1.text) && !/[a-h][1-8]/.test(h1.text) && !h1.cards, `a nudge: ${h1.text}`);
assert(h2.title === 'Move your knight on b5 to c7' && h2.cards.length === 2, `an answer: ${h2.title}`);
assert(C.hint(view('6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1'), S.look('6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1'), 2).text === 'That is checkmate.', 'mate is named');
const d = view('4k3/8/8/3q4/8/8/8/R3K2N w - - 0 1');
assert(C.danger(d).length === 1 && B.square(C.danger(d)[0]) === 'h1', 'what is in danger');

// every hint, comment and beginner's move holds up over whole games
let r = 11; const random = () => (r = r * 16807 % 2147483647) / 2147483647, words = new Set();
for (let g = 0; g < 6; g++) {
  const s = R.start(null);
  while (s.phase === 'play' && s.moves.length < 90) {
    const x = R.view(s, s.turn), a = S.look(x.from, x.moves, { nodes: 1500 }), m = C.novice(x, g / 6, random);
    assert(x.can.includes(m), `${m} is allowed`);
    const n1 = C.hint(x, a, 1), n2 = C.hint(x, a, 2), c = C.judge(x, { type: 'move', m }, a, S.look(x.from, [...x.moves, m], { nodes: 1500 }));
    for (const t of [n1.text, n2.title, n2.text, c ? c.text : 'x']) { words.add(t); if (/undefined|null|NaN|  | on (?![a-h][1-8]|the )|\bon $/.test(t) || !t) assert(false, `odd words: "${t}" at ${x.fen}`); }
    R.act(s, s.turn, { type: 'move', m });
  }
}
assert(words.size > 60, 'plenty to say');

if (process.env.LONG) console.log([...words].sort(() => random() - .5).slice(0, 60).join('\n'));

// a move that ends the game in a draw: the search looks at the board alone and does not know
const sans = l => { let u = view(); const out = []; for (const x of l.split(' ')) { const m = u.can.find(c => { const p = new B.Position(u.fen); return p.san(p.read(c)) === x; }); if (!m) throw new Error(x); out.push(m); u = view(undefined, out.join(' ')); } return u; };
v = sans('e4 d5 exd5 Qxd5 Nc3 Qe5+ Be2 Qxe2+ Qxe2 Nf6 Nf3 h6 O-O a6 Qe3 Ng8 Qe2 Nf6 Qe3 Ng8 Qe2');
assert(C.draws(v, 'g8f6') === 'repeat' && C.draws(v, 'e7e6') === null, 'the third time ends it');
j = judged(v, 'g8f6'); assert(j.symbol === '✓' && /three times/.test(j.text) && /behind/.test(j.text) && !/take the move back/.test(j.text), `saves a draw: ${JSON.stringify(j)}`);
{ const l = look(v), one = C.hint(v, l, 1), two = C.hint(v, l, 2);
  assert(/ends the game in a draw/.test(one.text) && !/[a-h][1-8]|knight/.test(one.text) && !one.cards, `the first hint says there is a draw, not where: ${one.text}`);
  assert(/f6/.test(two.title) && /comes up for the third time, so the game is a draw/.test(two.text), `the answer says why: ${two.title} ${two.text}`); }
v = sans('e4 d5 exd5 Qxd5 Nc3 Qe5+ Be2 Qxe2+ Qxe2 Nf6 Nf3 h6 O-O a6 Qe3 Ng8');
j = judged(v, 'e3e2'); assert(/already had/.test(j.text) && !/easier game/.test(j.text), `lets them repeat: ${j.text}`);
v = view('6k1/5ppp/8/8/8/8/5PPP/3Q2K1 b - - 99 80');
j = judged(v, 'g8f8'); assert(j.symbol === '✓' && /Fifty moves/.test(j.text), `fifty moves save it: ${JSON.stringify(j)}`);
v = view('6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 99 80');
j = judged(v, 'd1d2'); assert(j.symbol === '??' && /Fifty moves/.test(j.text) && /worth playing on/.test(j.text) && !/take the move back/.test(j.text), `a win let go: ${JSON.stringify(j)}`);
assert(judged(v, 'd1d8').title === 'Checkmate', 'checkmate on the fiftieth move still wins');
v = view('8/8/8/8/8/2k5/1p6/K7 w - - 0 1');
assert(C.draws(v, 'a1a2') === null && C.draws(view('8/8/8/8/8/8/1p1k4/K7 w - - 0 1'), 'a1b2') === 'bare', 'two kings are a draw');
assert(judged(view('8/8/8/8/8/8/1p1k4/K7 w - - 0 1'), 'a1b2')?.symbol !== '??', 'and taking the last pawn is no mistake');
j = judged(view('7k/8/6K1/8/8/8/8/5Q2 w - - 0 1'), 'f1f7'); assert(j.symbol === '??' && /always has a move/.test(j.text), `stalemate: ${j.text}`);
// "for nothing" only when nothing else is lost by it, and two of a kind are counted
const why = (fen, m) => { const p = new B.Position(fen); return C.reasons(p, C.facts(p, m)); };
assert(/^takes a knight(?! for nothing)/.test(why('r1bqr1k1/1ppp1ppp/8/p7/3P4/2n5/P1PQBPPP/R1B2RK1 w - - 0 1', 'd2c3')), 'the queen was guarding the bishop');
assert(/^takes a rook(?! for nothing)/.test(why('r6k/7R/p7/2pQP3/8/P7/2P2PPP/5RK1 b - - 0 1', 'h8h7')), 'the other rook can be taken');
assert(/^attacks their two rooks at the same time/.test(why('7k/2r1r3/8/8/8/2N5/8/6K1 w - - 0 1', 'c3d5')), 'two rooks');

console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
