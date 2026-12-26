// Looking back at a game.  node chess/test/analysis.test.js
const S = require('../js/search.js'), A = require('../js/analysis.js'), C = require('../js/coach.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const read = (moves, result, white = 0) => { const item = { when: 1, white, me: 0, moves: moves.split(' '), result }, views = A.replay(item), looks = views.map(v => A.pack(S.look(v.from, v.moves, { nodes: 30000, lines: 2 }))); return { item, views, looks, turns: A.turns(views, looks) }; };
// Black walks into mate
let g = read('e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7', { why: 'mate', winner: 0 });
assert(g.turns.length === 7 && g.turns[5].grade === 'blunder' && g.turns[5].player === 1, `the losing move: ${g.turns[5].grade}`);
assert(g.turns[6].after === 1 && A.standing(g.turns[6].after) === 'Winning' && g.turns[6].grade === 'best', 'mate is winning');
let s = A.summary(g.turns, 0);
assert(s.theirs.costly === 1 && !s.mine.costly && !s.worst.includes(5), 'whose mistake it was');
assert(/You/.test(A.headline(g.turns, g.item, 'the computer')), A.headline(g.turns, g.item, 'the computer'));
// the same game from the other chair
g = read('e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7', { why: 'mate', winner: 1 }, 1);
s = A.summary(g.turns, 0);
assert(s.worst[0] === 5 && /The computer/.test(A.headline(g.turns, g.item, 'the computer')), 'your worst move');
assert(/checkmate with their next move/.test(C.trouble(g.views[5], 'g8f6', g.looks[5], g.looks[6])), 'why it was bad');
// a draw thrown away by stalemate counts as a mistake
g = read('e2e4 e7e5 g1f3 b8c6 f3e5 c6e5', { why: 'agreed', winner: null });
assert(g.turns[4].grade === 'blunder' || g.turns[4].grade === 'mistake', `a knight for a pawn: ${g.turns[4].grade}`);
assert(/draw|level/i.test(A.headline(g.turns, g.item, 'Sam')), 'a draw is called one');
assert(A.replay({ white: 0, me: 0, moves: ['e2e5'], result: {} }) === null && A.replay(null) === null, 'nonsense');
assert(A.left({ before: .05, after: .01 }) === 'Losing by more' && A.left({ before: .3, after: .1 }) === 'Further behind', 'your move never sounds better than the one you missed');
console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
