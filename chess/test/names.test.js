// What a review calls each move, and the bird a game was like.  node chess/test/names.test.js
const S = require('../js/search.js'), B = require('../js/board.js'), A = require('../js/analysis.js'), N = require('../js/names.js'), G = require('../../js/gamecard.js');
let failures = 0;
const assert = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
const plain = t => t.replace(/[+#]/g, '');
function read(text) {
  const p = new B.Position(), sans = text.split(' '), moves = sans.map(s => { const m = p.legal().find(x => plain(p.san(x)) === plain(s)), t = B.write(m); p.make(m); return t; });
  const views = A.replay({ white: 0, me: 0, moves, result: { winner: 0, why: 'mate' } }), looks = views.map(v => N.look(v, o => S.look(o.from, o.moves, o.options))), turns = A.turns(views, looks), list = N.all(views, looks, turns);
  return { views, looks, turns, list, at: san => list[sans.lastIndexOf(san)] };
}
// Morphy's opera game: the queen given away for checkmate
let g = read('e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#');
assert(g.at('Qb8+') === 'brilliant', `the queen given away: ${g.at('Qb8+')}`);
assert(g.at('Qxf3') !== 'great' && g.at('Qxf3') !== 'brilliant', 'taking back is only ordinary');
assert(g.at('Rd8#') === 'best', `checkmate in one: ${g.at('Rd8#')}`);
let t = N.tally(g.list, g.turns, 0), own = g.turns.filter(x => x.player === 0).length;
assert(!t.mistake && !t.blunder && Object.values(t).reduce((a, b) => a + b, 0) <= own, 'the counts are his own moves');
assert(N.accuracy(g.views, g.turns, 0) > 90, `accuracy ${N.accuracy(g.views, g.turns, 0)}`);
assert(N.bird(g.list, g.turns, 0, { winner: 0 }) === 'swallow', 'a quick win');
assert(g.list[N.proudest(g.list, g.looks, g.turns, 0)] === 'brilliant', 'the move he got right');
// The queen left to be taken, and mate if it is
g = read('e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#');
assert(g.at('Nxe5') === 'brilliant' && g.at('Bxd1') === 'blunder', `${g.at('Nxe5')}, ${g.at('Bxd1')}`);
assert(N.accuracy(g.views, g.turns, 0) === null && N.bird(g.list, g.turns, 0, { winner: 0 }) === null, 'too short to compare');
// A queen thrown away is not brilliant
g = read('e4 e5 Qh5 Nc6 Qxf7+ Kxf7');
assert(g.at('Qxf7+') === 'blunder', `a queen for nothing: ${g.at('Qxf7+')}`);
// Every bird, the first that fits
const bird = (names, winner = null, low = .5) => N.bird(names, names.map(() => ({ player: 0, before: low })), 0, { winner }), many = (n, ...more) => [...Array(n).fill('good'), ...more];
for (const [want, got] of [['swan', bird(many(30), 0, .1)], ['kingfisher', bird(many(30, 'great', 'blunder'))], ['swallow', bird(many(15), 0)], ['owl', bird(many(75))], ['crane', bird(many(30))], ['sandpiper', bird(many(30, 'mistake'))], ['cormorant', bird(many(30, 'blunder'))], ['goose', bird(many(30, 'blunder', 'blunder', 'blunder'))]]) {
  assert(want === got, `${want}, not ${got}`);
  assert(G.BIRDS[want] && G.WHY[want] && /<svg/.test(G.scene(want, many(12, 'mistake', 'blunder'))), `${want} is drawn and explained`);
}
assert(G.longest(['good', 'mistake', 'good', 'good', 'slip', 'blunder', 'good']).join() === '2,4', 'the longest run');
for (const n of N.NOTED) assert(G.NAMES[n] && /<svg/.test(G.mark(n)), `${n} has a mark`);
console.log(failures ? `${failures} failures` : 'ALL TESTS PASSED');
process.exit(failures ? 1 : 0);
